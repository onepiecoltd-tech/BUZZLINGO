/* Small authored advanced scenarios, deliberately separate from the full word catalogue. */
import fs from 'node:fs';
const root = new URL('../', import.meta.url);
const data = JSON.parse(fs.readFileSync(new URL('content/curriculum/advanced-stories.json', root)));
const catalogue = JSON.parse(fs.readFileSync(new URL('dist/content/hsk-catalog.json', root)));
const vocabulary = new Set(catalogue.words.flatMap((w) => w.hanzi.split('|')).filter((w) => /^[\p{Script=Han}]+$/u.test(w)));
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
  const pack = { level, units: [], lessons: {}, items: {}, words: 0, complete: false };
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
    pack.lessons[id] = { id, level, unit: unit.id, n: i + 1, title: l.title, intro: l.mission, minutes: 8, words, extra: [], grammar: { ...l.grammar, ex: dialogue.filter((d) => l.grammar.title.split('…').filter(Boolean).every((part) => d.zh.includes(part))).slice(0, 1) }, dialogue, write: [], editorialDraft: true };
    unit.lessonIds.push(id);
    pack.words += words.length;
  });
  fs.writeFileSync(new URL(`dist/content/hsk${level}.js`, root), `/* Original BUZZLINGO advanced practice, editorial draft. */\n(window.BuzzPacks = window.BuzzPacks || []).push(${JSON.stringify(pack)});\n`);
  console.log(`HSK ${level} practice: ${unit.lessonIds.length} scenarios`);
}
