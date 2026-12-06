"""Build a searchable 2021 standard catalogue; stdlib only, no network at build time."""
import csv
import json
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
source = ROOT / 'content/sources/hsk30.csv'
translations = {}
for path in (ROOT / 'content/vi').glob('hsk*.tsv'):
    for line in path.read_text().splitlines():
        if '\t' in line and not line.startswith('#'):
            key, meaning, *_ = line.split('\t')
            translations[key] = meaning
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
advanced_vi = {}
lesson_ids = set()


def add_example(entry, lesson_id, lesson_title, headword, meaning, chinese, vietnamese):
    assert headword in entry['Simplified'].split('|') and headword in chinese, (lesson_id, headword)
    assert meaning.strip() and vietnamese.strip(), (lesson_id, headword)
    entry_id = entry['ID']
    assert all(example['lessonId'] != lesson_id for example in examples[entry_id]), (lesson_id, headword)
    advanced_vi.setdefault(entry_id, meaning)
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

rows = []
for entry in entries:
    entry_id = entry['ID']
    meaning = translations.get(entry['Simplified'], '')
    if entry['Level'] == '7-9' or not meaning:
        meaning = advanced_vi.get(entry_id, meaning)
    rows.append({'id': entry_id, 'band': entry['Level'], 'hanzi': entry['Simplified'],
                 'pinyin': entry['Pinyin'], 'pos': entry['POS'], 'vi': meaning})
    if entry_id in examples:
        rows[-1]['examples'] = examples[entry_id]

expected = {'1': 500, '2': 772, '3': 973, '4': 1000, '5': 1071, '6': 1140, '7-9': 5636}
assert {band: sum(row['band'] == band for row in rows) for band in expected} == expected
assert len({row['id'] for row in rows}) == 11092
data = {'standard': 'GF0025-2021', 'source': 'https://github.com/ivankra/hsk30',
        'revision': '4ff9e3915ce87baaecd7ebe263085573a4ea3192', 'license': 'MIT',
        'counts': expected, 'words': rows}
(ROOT / 'dist/content/hsk-catalog.json').write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')))
(ROOT / 'dist/content/HSK30-LICENSE.txt').write_text((ROOT / 'content/sources/HSK30-LICENSE.txt').read_text())
print(f'Catalogue: {len(rows)} entries; advanced shared band: {expected["7-9"]}')
