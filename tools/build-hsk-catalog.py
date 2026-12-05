"""Build a searchable 2021 standard catalogue; stdlib only, no network at build time."""
import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
source = ROOT / 'content/sources/hsk30.csv'
translations = {}
for path in (ROOT / 'content/vi').glob('hsk*.tsv'):
    for line in path.read_text().splitlines():
        if '\t' in line and not line.startswith('#'):
            key, meaning, *_ = line.split('\t')
            translations[key] = meaning
rows = []
advanced = json.loads((ROOT / 'content/curriculum/advanced-stories.json').read_text())
advanced_vi = {word['sourceId']: word['vi'] for lesson in advanced['lessons'] for word in lesson['words']}
workshops = json.loads((ROOT / 'content/curriculum/advanced-workshops.json').read_text())
workshop_vi = {hanzi: meaning for lesson in workshops for hanzi, _, meaning in lesson['words']}
for entry in csv.DictReader(source.open()):
    rows.append({'id': entry['ID'], 'band': entry['Level'], 'hanzi': entry['Simplified'],
                 'pinyin': entry['Pinyin'], 'pos': entry['POS'],
                 'vi': advanced_vi.get(entry['ID'], translations.get(entry['Simplified'], workshop_vi.get(entry['Simplified'], '')))})
expected = {'1': 500, '2': 772, '3': 973, '4': 1000, '5': 1071, '6': 1140, '7-9': 5636}
assert {band: sum(row['band'] == band for row in rows) for band in expected} == expected
assert len({row['id'] for row in rows}) == 11092
data = {'standard': 'GF0025-2021', 'source': 'https://github.com/ivankra/hsk30',
        'revision': '4ff9e3915ce87baaecd7ebe263085573a4ea3192', 'license': 'MIT',
        'counts': expected, 'words': rows}
(ROOT / 'dist/content/hsk-catalog.json').write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')))
(ROOT / 'dist/content/HSK30-LICENSE.txt').write_text((ROOT / 'content/sources/HSK30-LICENSE.txt').read_text())
print(f'Catalogue: {len(rows)} entries; advanced shared band: {expected["7-9"]}')
