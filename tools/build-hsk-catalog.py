"""Build a searchable 2021 standard catalogue; stdlib only, no network at build time."""
import csv
import json
import re
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
source = ROOT / 'content/sources/hsk30.csv'
# Keep each source ID, including homographs and multipart entries, distinct.
# Editorial data lives here so neither importing nor rebuilding calls any API.
cards = {}
for level in range(1, 8):
    with (ROOT / f'content/cards/hsk{level}.tsv').open(encoding='utf-8', newline='') as file:
        for card in csv.DictReader(file, delimiter='\t'):
            if not all(value and value.strip() for value in card.values()):
                raise ValueError(f'Empty card field: {card}')
            key = card['id']
            if key in cards or not key.startswith(f'L{level}-'):
                raise ValueError(f'Duplicate or misplaced card: {key}')
            cards[key] = card

curriculum = ROOT / 'content/curriculum'
advanced = json.loads((curriculum / 'advanced-stories.json').read_text())
workshops = json.loads((curriculum / 'advanced-workshops.json').read_text())
glossary = json.loads((curriculum / 'advanced-glossary.json').read_text())
with source.open(encoding='utf-8') as csv_file:
    entries = list(csv.DictReader(csv_file))
by_id = {entry['ID']: entry for entry in entries}
by_hanzi = defaultdict(list)
for entry in entries:
    for form in entry['Simplified'].split('|'):
        by_hanzi[form].append(entry)

examples = defaultdict(list)
lesson_ids = set()


def add_example(entry, lesson_id, lesson_title, headword, meaning, chinese, vietnamese):
    assert headword in entry['Simplified'].split('|') and headword in chinese, (lesson_id, headword)
    assert meaning.strip() and vietnamese.strip(), (lesson_id, headword)
    entry_id = entry['ID']
    assert all(example['lessonId'] != lesson_id for example in examples[entry_id]), (lesson_id, headword)
    examples[entry_id].append({
        'lessonId': lesson_id, 'lessonTitle': lesson_title, 'vi': meaning, 'zh': chinese, 'translation': vietnamese,
    })


def resolve_headword(headword):
    [entry] = by_hanzi[headword]
    return entry


for kind, lessons in [('story', advanced['lessons']), ('workshop', workshops)]:
    lessons_per_level = Counter()
    for lesson in lessons:
        level = lesson['level']
        lessons_per_level[level] += 1
        lesson_id = f'h{level}-{kind}-{lessons_per_level[level]}'
        lesson_ids.add(lesson_id)
        if kind == 'story':
            lines = [(line['zh'], line['vi']) for line in lesson['dialogue']]
            words = [(by_id[word['sourceId']], word['hanzi'], word['vi']) for word in lesson['words']]
            texts = [chinese for chinese, _ in lines]
        else:
            lines = [(chinese, vietnamese) for _, chinese, _, vietnamese in lesson['lines']]
            words = [(resolve_headword(word), word, meaning) for word, _, meaning in lesson['words']]
            texts = [chinese for chinese, _ in lines] + [
                lesson['listen'][0], lesson['read'][0], lesson['write'][1], lesson['translate'][1], lesson['speak'][1],
            ]
        for entry, headword, meaning in words:
            chinese, vietnamese = next(line for line in lines if headword in line[0])
            add_example(entry, lesson_id, lesson['title'], headword, meaning, chinese, vietnamese)
        for headword, meaning, chinese, vietnamese in glossary.get(lesson_id, []):
            assert any(chinese in text for text in texts), (lesson_id, chinese)
            add_example(resolve_headword(headword), lesson_id, lesson['title'], headword, meaning, chinese, vietnamese)
assert glossary.keys() <= lesson_ids

def reading_key(text):
    # The model may surface 一 and 不 with their contextual tones.
    text = text.lower().replace('bú', 'bù').replace('yì', 'yī').replace('yí', 'yī')
    return ''.join(ch for ch in text if ch.isalpha())


if cards.keys() != by_id.keys():
    raise ValueError(f'Card IDs differ from HSK source: {cards.keys() ^ by_id.keys()}')
rows = []
for entry in entries:
    entry_id = entry['ID']
    card = cards[entry_id]
    word = card['word']
    if not re.fullmatch('[一-鿿]+', word) or word not in entry['Simplified'].replace('（一）', '').replace('（不）', ''):
        raise ValueError(f'Check headword: {entry_id} {word}')
    if word not in card['zh'] or len(card['zh']) > 16:
        raise ValueError(f'Check sentence: {entry_id}')
    if not reading_key(card['reading']) or reading_key(card['reading']) not in reading_key(card['py']):
        raise ValueError(f'Check pronunciation: {entry_id}')
    if re.search('[一-鿿]', card['py'] + card['translation']) or not re.search('[a-zA-Z]', card['translation']):
        raise ValueError(f'Check translation and pinyin: {entry_id}')
    if card['gloss'] not in ('buzz', 'cvdict') or not re.fullmatch(r'original|lesson|hsk3-\d{5}', card['source']):
        raise ValueError(f'Check provenance: {entry_id}')
    sample = {key: card[key] for key in ('zh', 'py', 'translation', 'source')}
    rows.append({'id': entry_id, 'band': entry['Level'], 'hanzi': entry['Simplified'],
                 'pinyin': entry['Pinyin'], 'pos': entry['POS'], 'vi': card['vi'],
                 'word': word, 'reading': card['reading'], 'gloss': card['gloss'],
                 'examples': [sample, *examples[entry_id]]})

expected = {'1': 500, '2': 772, '3': 973, '4': 1000, '5': 1071, '6': 1140, '7-9': 5636}
assert {band: sum(row['band'] == band for row in rows) for band in expected} == expected
assert len({row['id'] for row in rows}) == 11092
data = {'standard': 'GF0025-2021', 'source': 'https://github.com/ivankra/hsk30',
        'revision': '4ff9e3915ce87baaecd7ebe263085573a4ea3192', 'sourceLicense': 'MIT',
        'license': 'See HSK-CARDS-CREDITS.txt for individual licenses',
        'credits': 'HSK-CARDS-CREDITS.txt', 'counts': expected, 'words': rows}
(ROOT / 'dist/content/hsk-catalog.json').write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')))
(ROOT / 'dist/content/HSK30-LICENSE.txt').write_text((ROOT / 'content/sources/HSK30-LICENSE.txt').read_text())
print(f'Catalogue: {len(rows)} entries; advanced shared band: {expected["7-9"]}')
