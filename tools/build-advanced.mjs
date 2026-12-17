/* Build the advanced story and workshop packs from authored material. */
import fs from 'node:fs';
import { createHash } from 'node:crypto';
const root = new URL('../', import.meta.url);
const data = JSON.parse(fs.readFileSync(new URL('content/curriculum/advanced-stories.json', root)));
const workshops = JSON.parse(fs.readFileSync(new URL('content/curriculum/advanced-workshops.json', root)));
const translations = JSON.parse(fs.readFileSync(new URL('content/curriculum/advanced-translation.json', root)));
const assessments = JSON.parse(fs.readFileSync(new URL('content/curriculum/advanced-assessment.json', root)));
const catalogue = JSON.parse(fs.readFileSync(new URL('dist/content/hsk-catalog.json', root)));
const audio = JSON.parse(fs.readFileSync(new URL('content/curriculum/advanced-audio.json', root)));
const vocabulary = new Set(catalogue.words.flatMap((w) => w.hanzi.split('|')).filter((w) => /^[\p{Script=Han}]+$/u.test(w)));
const catalogueByHanzi = new Map();
const lessonGlossaries = new Map();
for (const entry of catalogue.words) {
  for (const form of entry.hanzi.split('|')) catalogueByHanzi.set(form, entry);
  for (const example of entry.examples || []) {
    if (!example.lessonId) continue; // Standalone word card, not an extra lesson.
    if (!lessonGlossaries.has(example.lessonId)) lessonGlossaries.set(example.lessonId, []);
    const { vi, zh, translation } = example;
    lessonGlossaries.get(example.lessonId).push({ id: entry.id, hanzi: entry.hanzi, pinyin: entry.pinyin, vi, zh, translation });
  }
}

function workshopAudio(id, text) {
  const file = `${id}.mp3`;
  const digest = createHash('sha256').update(text).digest('hex');
  if (audio[id]?.file !== file || audio[id]?.textSha256 !== digest) throw new Error(`Regenerate the audio for ${id}`);
  const src = `assets/audio/workshops/${file}`;
  if (!fs.statSync(new URL(`dist/${src}`, root), { throwIfNoEntry: false })?.size) throw new Error(`Missing ${src}`);
  return src;
}

function tokens(text) {
  const result = [];
  for (const span of text.match(/[\p{Script=Han}]+/gu) || []) {
    let i = 0;
    while (i < span.length) {
      let size = Math.min(8, span.length - i);
      while (size > 1 && !vocabulary.has(span.slice(i, i + size))) size--;
      result.push(span.slice(i, i + size)); i += size;
    }
  }
  return result;
}
for (const level of [7, 8, 9]) {
  const pack = { level, units: [], lessons: {}, items: {}, words: 0, course: 'advanced' };
  const unit = { id: `h${level}u1`, level, title: ['Tiếng nói cộng đồng', 'Phòng ý tưởng mở', 'Câu chuyện đi xa'][level - 7], goal: 'Nghe ý kiến, hiểu ngữ cảnh và tự diễn đạt bằng tiếng Trung.', lessonIds: [] };
  pack.units.push(unit);
  data.lessons.filter((l) => l.level === level).forEach((l, i) => {
    const id = `h${level}-story-${i + 1}`;
    const dialogue = l.dialogue.map((d) => ({ ...d, tokens: tokens(d.zh) }));
    const words = l.words.map((w) => {
      const wid = `${id}-${w.hanzi}`;
      pack.items[wid] = { ...w, id: wid, kind: 'word', level, lesson: id };
      return wid;
    });
    dialogue.forEach((d, j) => {
      pack.items[`${id}.${j}`] = { id: `${id}.${j}`, hanzi: d.zh, pinyin: d.py, vi: d.vi, parts: d.tokens, kind: 'sentence', level, lesson: id };
    });
    pack.lessons[id] = { id, level, unit: unit.id, n: i + 1, title: l.title, intro: l.mission, minutes: 8, words, extra: [], grammar: { ...l.grammar, ex: dialogue.filter((d) => l.grammar.title.split('…').filter(Boolean).every((part) => d.zh.includes(part))).slice(0, 1) }, dialogue, write: [] };
    pack.lessons[id].glossary = lessonGlossaries.get(id);
    unit.lessonIds.push(id);
    pack.words += words.length;
  });
  const workshopUnit = {
    id: `h${level}u2`, level,
    title: ['Thực hành với cộng đồng', 'Đọc số liệu và lập luận', 'Diễn đàn Việt–Trung'][level - 7],
    goal: 'Nghe, đọc, viết, dịch và trình bày từ tài liệu gốc.',
    lessonIds: [],
  };
  pack.units.push(workshopUnit);
  workshops.filter((workshop) => workshop.level === level).forEach((workshop, index) => {
    const id = `h${level}-workshop-${index + 1}`;
    const reverseTranslation = translations[id];
    const assessment = assessments[id];
    for (const skill of ['listen', 'read']) {
      const [prompt, options, reason] = assessment?.[skill] || [];
      if (!prompt || !reason || options?.length !== 3 || new Set(options).size !== 3) throw new Error(`Invalid assessment for ${id}: ${skill}`);
    }
    if (!reverseTranslation?.source || !reverseTranslation.model || reverseTranslation.criteria?.length < 2) {
      throw new Error(`Missing Chinese-to-Vietnamese translation for ${id}`);
    }
    const words = workshop.words.map(([hanzi, pinyin, vi]) => {
      const entry = catalogueByHanzi.get(hanzi);
      if (!entry) throw new Error(`Missing catalogue word: ${hanzi}`);
      const wordId = `${id}-${hanzi}`;
      pack.items[wordId] = { id: wordId, hanzi, pinyin, vi, kind: 'word', level, lesson: id, sourceId: entry.id, sourceBand: entry.band };
      return wordId;
    });
    const dialogue = workshop.lines.map(([sp, zh, py, vi], i) => {
      const parts = tokens(zh);
      const sentenceId = `${id}.${i}`;
      pack.items[sentenceId] = { id: sentenceId, hanzi: zh, pinyin: py, vi, parts, kind: 'sentence', level, lesson: id };
      return { sp, zh, py, vi, tokens: parts };
    });
    const [title, note] = workshop.grammar;
    pack.lessons[id] = {
      id, level, unit: workshopUnit.id, n: unit.lessonIds.length + index + 1,
      title: workshop.title, intro: workshop.goal, minutes: 22, words, dialogue, glossary: lessonGlossaries.get(id),
      listeningAudio: workshopAudio(id, workshop.listen[0]),
      assessment,
      grammar: { title, note, ex: [dialogue.find((line) => title.split('…').filter(Boolean).every((part) => line.zh.includes(part))) || dialogue[1]] },
      workshop: { ...Object.fromEntries(['listen', 'read', 'write', 'translate', 'speak'].map((skill) => [skill, workshop[skill]])), reverseTranslation },
    };
    workshopUnit.lessonIds.push(id);
    pack.words += words.length;
  });
  fs.writeFileSync(new URL(`dist/content/hsk${level}.js`, root), `/* Original BUZZLINGO advanced stories and workshops. */\n(window.BuzzPacks = window.BuzzPacks || []).push(${JSON.stringify(pack)});\n`);
  console.log(`HSK ${level} practice: ${unit.lessonIds.length} stories and ${workshopUnit.lessonIds.length} workshops`);
}
