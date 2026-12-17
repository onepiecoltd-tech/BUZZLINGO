# HSK journey and content coverage

The application opens all HSK 1–9 destinations and every available lesson without prerequisites. Selecting a destination saves `profile.hskLevel` in the existing local/cloud profile JSON; no database migration is required. An unfinished lesson remains the first recommendation until the learner resumes it or chooses another lesson. Placement is optional self-assessment, not an official qualification.

## Data provenance

- Catalogue: **GF0025-2021**, 11,092 entries: 500 / 772 / 973 / 1,000 / 1,071 / 1,140 / **5,636 shared advanced entries**. These are incremental counts, not cumulative counts.
- Source: https://github.com/ivankra/hsk30 at `4ff9e3915ce87baaecd7ebe263085573a4ea3192`. `content/sources/hsk30.csv` is the upstream CSV, including official entry IDs and variant headwords. MIT notice is retained in both source and published content.
- `tools/build-hsk-catalog.py` joins all 11,092 source IDs to the seven UTF-8 tables in `content/cards/`. Each row has a headword and reading for the card, a Vietnamese gloss, a Chinese example (at most 16 characters including punctuation), its pinyin and Vietnamese translation. Keep homographs and variants keyed by ID. The build runs offline with Python’s standard library.
- The advanced glossary includes translations of phrases and sentences from all 18 advanced lessons. The catalogue and pinyin flashcards display these examples, and each lesson introduces its own glossary. Additional entries are maintained in `content/curriculum/advanced-glossary.json`.
- HSK 7, 8 and 9 **do not have separate official vocabulary lists in this standard**. Their shared catalogue is available in all three destinations. BUZZLINGO's three advanced stories are an editorial organization, not a purported official subdivision.
- The current exam syllabus is a separate resource: https://www.chinesetest.cn/syllabus. The application explicitly distinguishes the 2021 proficiency standard from the newer exam syllabus; this release does not claim to have imported the latter.

The first example in each record belongs to the card. Subsequent examples carry a `lessonId` and remain attached to their lessons. The `gloss` and `source` fields identify the origin of meanings and examples. See [credits and licenses](../dist/content/HSK-CARDS-CREDITS.txt) for CVDICT, CC-CEDICT, HSK 3.0 word data by Yujay and BUZZLINGO contributions. Some translations are machine-assisted. Validation checks coverage and form, and editorial review is still needed for sense and usage.

## Learning coverage

- HSK 7–9 has six lessons per destination: three story lessons with stable IDs and three integrated workshops. The story lessons introduce vocabulary and dialogue. Workshops progress from community communication to evaluating evidence and facilitating intercultural dialogue.
- Each workshop includes an original listening passage, reading inference, written response, translation in both directions and a recorded speaking response. Reading and listening questions have explained answers. Open responses use model answers and self-assessment criteria and do not create SRS cards or automatically score language quality. The progress screen counts self-assessed translation attempts by direction.
- The web catalogue includes **Mỗi giờ một từ** under **Lộ trình → Mở kho từ**. It rotates through the selected band every local hour from 07:00 to 22:00 and holds the last card overnight. Filtering results does not change the rotation. This is an in-page feature. A native home screen widget would require a mobile client.
- All levels support bookmarks, pinyin practice, word playback and normal or slow sentence playback with the existing speech engine. Saved-word practice shuffles bookmarks for the current band. HSK 7–9 share bookmarks and cards.
- The workshops follow the five skill areas of the shared [Chinese Test Service HSK 7–9 exam](https://www.chinesetest.cn/HSK/7-9). Their passages are shorter than exam passages, and the lessons are BUZZLINGO practice, with no official score or full-length mock exam.
- The nine workshop listening passages use pre-rendered Mandarin MP3s with normal and slow playback. Device speech remains available if a clip fails to load. Learners can replay the audio with the transcript after answering and practice shadowing.

Each advanced level offers a BUZZLINGO self-check with three listening and three reading questions based on workshop materials, plus writing, translation in both directions, and speaking. The latest completed attempt saves a summary by skill. The self-check tracks skipped items, gives no XP, and leaves the active lesson and spaced repetition schedule intact.

## Build and verification

```sh
npm run build:catalog
npm run build:advanced
npm test
```

If a listening passage changes, regenerate the MP3s and their transcript checksums before building the packs. Use Python with `sherpa-onnx==2.0.3`, NumPy, FFmpeg with libmp3lame, and the extracted [MeloTTS Chinese export](https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-melo-tts-zh_en.tar.bz2). The export used here has model SHA-256 `bf30582eb1b012250a35b1a4a80e7dfbcf8485e7bb9de0d95efbbeef0e4ad86d`. The MP3s use the [MyShell MeloTTS Chinese voice](https://huggingface.co/myshell-ai/MeloTTS-Chinese). See `dist/assets/audio/workshops/MeloTTS-LICENSE.txt`.

```sh
python tools/build-advanced-audio.py /path/to/vits-melo-tts-zh_en
npm run build:advanced
```

The existing `npm run build:content` still builds HSK 1–6. No paid APIs, new services, credential flows or MCP protocol changes are needed. Netlify continues publishing `dist` and its existing functions.

Design borrows Craftbyte's charcoal, warm gold, strong typography and thin-bordered cards, without copying its brand assets. Bắp and Blu artwork is unchanged. Learning dialogs retain a light reading/handwriting workspace.

## Nhớ từ trong tình huống

Từ **Lộ trình** ở mỗi cấp HSK hoặc **Ôn tập**, người học có thể luyện ba mục từ trong một tình huống cùng Bắp và Blu. Có chín tình huống, 27 từ, 27 câu mẫu có âm thanh Quan thoại tổng hợp và 54 câu điền từ có bản dịch Việt. Từ mục tiêu thuộc danh mục 2021. Nhóm 7–9 dùng chung một dải từ, ba tình huống là cách ứng dụng tổ chức bài học.

Airlearn giới thiệu từ và ngữ cảnh trước phần luyện. Duolingo cho người học mở bài luyện theo nhu cầu và dùng lịch ôn cá nhân. BUZZLINGO áp dụng hai ý này vào một lượt học ngắn. [Airlearn](https://apps.apple.com/us/app/airlearn-language-learning/id6479639235) · [Duolingo](https://blog.duolingo.com/spaced-repetition-for-learning/)

Ở lượt đầu, người học có thể nghe ví dụ rồi tự điền từ bằng chữ Hán hoặc pinyin có thanh trong một câu khác. Câu sai được giải thích và quay lại bằng ngữ cảnh thứ hai. Những lần sau, bộ lập lịch hiện có ưu tiên các mục đến hạn. Việc tự điền từ và ôn cách quãng dựa trên các thí nghiệm về ghi nhớ từ ngoại ngữ. Nghiên cứu của Kim và Webb ghi nhận lợi ích sau hai tuần cho cả bài điền từ và thẻ từ. [Karpicke & Roediger, 2008](https://doi.org/10.1126/science.1152408) · [Kim & Webb, 2023](https://doi.org/10.1111/modl.12879)

Màn hình **Tiến bộ** hiển thị số lần tự điền đúng ngay lần đầu sau ít nhất bảy ngày kể từ lần trả lời gần nhất cho cùng mục. Mẫu số gồm cả những lần bấm “Chưa nhớ”. Đây là dữ liệu mô tả của người học trong lịch sử còn lưu. Việc xác định mức tăng tốc độ học sẽ cần đo trên người dùng BUZZLINGO.

Để dựng lại 27 tệp MP3, dùng cùng mô hình và môi trường Python ở trên. Lệnh `python tools/build-advanced-audio.py /path/to/vits-melo-tts-zh_en --recall` ghi các tệp cùng mã kiểm tra văn bản vào manifest. Điều khoản của mô hình đi kèm [MeloTTS](../dist/assets/audio/workshops/MeloTTS-LICENSE.txt).
