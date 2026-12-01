# HSK journey and content coverage

The application opens all HSK 1–9 destinations and every available lesson without prerequisites. Selecting a destination saves `profile.hskLevel` in the existing local/cloud profile JSON; no database migration is required. An unfinished lesson remains the first recommendation until the learner resumes it or chooses another lesson. Placement is optional self-assessment, not an official qualification.

## Data provenance

- Catalogue: **GF0025-2021**, 11,092 entries: 500 / 772 / 973 / 1,000 / 1,071 / 1,140 / **5,636 shared advanced entries**. These are incremental counts, not cumulative counts.
- Source: https://github.com/ivankra/hsk30 at `4ff9e3915ce87baaecd7ebe263085573a4ea3192`. `content/sources/hsk30.csv` is the upstream CSV, including official entry IDs and variant headwords. MIT notice is retained in both source and published content.
- `tools/build-hsk-catalog.py` adds available Vietnamese glosses from existing BUZZLINGO translations and the new authored scenarios. Missing Vietnamese glosses stay empty and the UI explicitly marks them. No machine translation service is called.
- HSK 7, 8 and 9 **do not have separate official vocabulary lists in this standard**. Their shared catalogue is available in all three destinations. BUZZLINGO's three advanced stories are an editorial organization, not a purported official subdivision.
- The current exam syllabus is a separate resource: https://www.chinesetest.cn/syllabus. The application explicitly distinguishes the 2021 proficiency standard from the newer exam syllabus; this release does not claim to have imported the latter.

## Learning coverage

- Existing HSK 1–6 vocabulary/curriculum retained, with existing authored early stories preserved.
- Nine new bilingual advanced scenarios, three per destination, in `content/curriculum/advanced-stories.json`. They introduce 27 vocabulary slots, some deliberately reviewing lower-band words. Each has a story, mission, word practice, grammar, dialogue, speaking and sentence production.
- New scenarios and Vietnamese glosses require teacher review. HSK 7–9 is **not** a complete advanced exam-preparation course. The UI reports this next to the selected destination.
- `dist/js/journey.js` supplies a nine-destination narrative and context for generated lessons that previously had no story. These contextual openings do not constitute fully authored episodes for every lesson.
- Search handles Hanzi, accented/unaccented pinyin and available Vietnamese. It loads the catalogue only on request and renders 40 results at a time. Lesson packs load on selection or to restore saved learning data.

## Build and verification

```sh
npm run build:advanced
npm run build:catalog
npm test
```

The existing `npm run build:content` still builds HSK 1–6. No paid APIs, new services, credential flows or MCP protocol changes are needed. Netlify continues publishing `dist` and its existing functions.

Design borrows Craftbyte's charcoal, warm gold, strong typography and thin-bordered cards, without copying its brand assets. Bắp and Blu artwork is unchanged. Learning dialogs retain a light reading/handwriting workspace.
