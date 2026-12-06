const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createHash } = require('node:crypto');
const Journey = require('../dist/js/journey.js');
const LessonGen = require('../dist/js/lessongen.js');
const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const catalogue = JSON.parse(read('dist/content/hsk-catalog.json'));
const advancedAudio = JSON.parse(read('content/curriculum/advanced-audio.json'));

test('nine destinations are open without prerequisites; invalid levels rejected', () => {
  assert.deepEqual(Journey.places.map((p) => p.level), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  for (let level = 1; level <= 9; level++) assert.equal(Journey.canSelect(level), true);
  for (const level of [0, -1, 10, null, undefined, 'garbage']) assert.equal(Journey.canSelect(level), false);
});

test('catalogue preserves official 2021 counts and a single advanced band', () => {
  assert.equal(catalogue.standard, 'GF0025-2021');
  assert.equal(catalogue.words.length, 11092);
  assert.equal(new Set(catalogue.words.map((w) => w.id)).size, 11092);
  assert.deepEqual(Object.fromEntries(Object.keys(catalogue.counts).map((band) => [band, catalogue.words.filter((w) => w.band === band).length])), catalogue.counts);
  for (const level of [7, 8, 9]) assert.equal(Journey.search(catalogue.words, level, '').length, 5636);
  assert.equal(Journey.search(catalogue.words, 1, '').length, 500);
  assert.ok(Journey.search(catalogue.words, 9, 'gongshi').some((w) => w.hanzi === '共识'));
  assert.ok(Journey.search(catalogue.words, 8, '假设').some((w) => w.hanzi === '假设'));
  assert.equal(Journey.search(catalogue.words, 8, '<script>').length, 0);
  const vietnameseWords = Journey.search(catalogue.words, 9, '', { withMeaning: true });
  assert.ok(vietnameseWords.length >= 80 && vietnameseWords.every((word) => word.vi));
  assert.ok(Journey.search(vietnameseWords, 9, 'khung gio').some((word) => word.hanzi === '时段'));
  const savedIds = new Set(['L7-1388']);
  for (const level of [7, 8, 9]) {
    assert.deepEqual(Journey.search(catalogue.words, level, 'gongshi', { savedIds, withMeaning: true }).map((word) => word.hanzi), ['共识']);
  }
  assert.deepEqual(Journey.search(catalogue.words, 9, '', { savedIds: new Set() }), []);
});

test('all new scenarios generate playable, scored lessons, with Vietnamese and pinyin', () => {
  const ctx = { window: { BuzzPacks: [] } };
  vm.createContext(ctx);
  for (const level of [7, 8, 9]) vm.runInContext(read(`dist/content/hsk${level}.js`), ctx);
  const C = { items: {}, lessons: {} };
  for (const pack of ctx.window.BuzzPacks) {
    Journey.enrich(pack);
    assert.equal(pack.course, 'advanced');
    assert.equal(Object.keys(pack.lessons).length, 6);
    assert.equal(pack.units.length, 2);
    assert.equal(Object.values(pack.lessons).filter((lesson) => lesson.workshop).length, 3);
    Object.assign(C.items, pack.items);
    Object.assign(C.lessons, pack.lessons);
  }
  const generator = LessonGen.create(C);
  const clips = new Set();
  for (const lesson of Object.values(C.lessons)) {
    const steps = generator.stepsFor(lesson);
    const types = new Set(steps.map((s) => s.type));
    for (const type of ['story', 'learn', 'note', 'choice', 'dialogue', 'speak', 'compose']) assert.ok(types.has(type), `${lesson.id}: ${type}`);
    assert.equal(new Set(steps.map((s) => s.id)).size, steps.length);
    assert.ok(steps.some((s) => !s.unscored && s.type === 'choice'));
    for (const line of lesson.dialogue) assert.ok(line.zh && line.py && line.vi);
    for (const id of lesson.words) {
      assert.ok(C.items[id].vi && C.items[id].pinyin);
      assert.ok(catalogue.words.some((w) => w.id === C.items[id].sourceId));
      assert.ok(!id.includes(':'), 'word IDs must not collide with skill key separators');
      const entry = lesson.glossary.find((word) => word.id === C.items[id].sourceId);
      assert.ok(entry && entry.zh.includes(C.items[id].hanzi) && entry.translation, id);
    }
    if (lesson.workshop) {
      const tasks = steps.filter((step) => step.id.includes(':workshop-'));
      assert.deepEqual(tasks.map((step) => step.skill), ['audio', 'read', 'write', 'produce', 'produce', 'speak']);
      assert.ok(tasks.every((task) => task.noSchedule && C.items[task.itemId]));
      assert.equal(tasks[0].audio.text, tasks[0].transcript);
      assert.equal(tasks[0].requireAudio, true);
      const manifest = advancedAudio[lesson.id];
      assert.equal(tasks[0].audio.src, `assets/audio/workshops/${manifest.file}`);
      assert.equal(manifest.textSha256, createHash('sha256').update(tasks[0].transcript).digest('hex'));
      const clip = fs.readFileSync(path.join(__dirname, '..', 'dist', tasks[0].audio.src));
      assert.ok((clip[0] === 0xff && (clip[1] & 0xe0) === 0xe0) || clip.subarray(0, 3).toString() === 'ID3');
      assert.ok(clip.length > 30000 && clip.length < 250000, tasks[0].audio.src);
      clips.add(tasks[0].audio.src);
      assert.ok(tasks[1].stimulus.passage.length >= 70);
      assert.ok(tasks.slice(2, 5).every((task) => task.criteria.length >= 2 && task.model));
      assert.deepEqual(tasks[2].sources, [tasks[0].transcript, tasks[1].stimulus.passage]);
      const range = tasks[2].prompt.match(/(\d+)–(\d+) chữ Hán/);
      assert.ok(range, lesson.id);
      const count = tasks[2].model.match(/\p{Script=Han}/gu).length;
      assert.ok(count >= Number(range[1]) && count <= Number(range[2]), `${lesson.id}: ${count} chữ Hán`);
      assert.equal(tasks[3].id, `${lesson.id}:workshop-translate`);
      assert.equal(tasks[3].translationSource.lang, 'vi');
      assert.equal(tasks[4].id, `${lesson.id}:workshop-translate-vi`);
      assert.equal(tasks[4].translationSource.lang, 'zh-Hans');
      assert.equal(tasks[4].responseLang, 'vi');
      assert.ok(tasks[4].translationSource.text.match(/\p{Script=Han}/gu).length >= 40);
      assert.ok(!/\p{Script=Han}/u.test(tasks[4].model));
      assert.ok(tasks[5].openResponse && tasks[5].recall);
    }
    for (const step of steps.filter((s) => s.type === 'choice')) {
      assert.ok(step.answer >= 0 && step.answer < step.options.length);
      assert.equal(new Set(step.options.map((o) => o[0])).size, step.options.length);
      if (step.title === 'Hiểu hội thoại') {
        const sentence = C.items[step.itemId];
        assert.ok(step.stimulus?.hanzi === sentence.hanzi || step.prompt.includes(sentence.vi), `${step.id}: missing source sentence`);
      }
    }
  }
  assert.equal(clips.size, 9);
  for (const level of [7, 8, 9]) {
    const lessons = Object.values(C.lessons).filter((lesson) => lesson.level === level && lesson.workshop);
    const quiz = generator.advancedAssessment(lessons, () => 0.5);
    assert.deepEqual(quiz.map((step) => step.assessmentSection), ['listen', 'listen', 'listen', 'read', 'read', 'read', 'write', 'translate', 'translate-vi', 'speak']);
    assert.equal(new Set(quiz.map((step) => step.id)).size, quiz.length);
    assert.deepEqual(generator.advancedAssessment(lessons.slice(0, 2)), []);
    assert.ok(quiz.every((step) => step.noSchedule && C.items[step.itemId]));
    for (const [i, step] of quiz.slice(0, 6).entries()) {
      const lesson = lessons[i % 3];
      const skill = i < 3 ? 'listen' : 'read';
      assert.equal(step.options[step.answer][0], lesson.assessment[skill][1][0]);
      assert.notEqual(step.prompt, lesson.workshop[skill][1]);
      assert.ok(step.allowSkip);
      if (skill === 'listen') assert.equal(step.audio.src, lesson.listeningAudio);
    }
    const report = LessonGen.assessmentReport(quiz, [
      { sid: quiz[0].id, correct: true }, { sid: quiz[1].id, skipped: true },
      { sid: quiz[2].id, correct: true, degraded: true }, { sid: quiz[6].id, correct: true, verified: false },
    ]);
    assert.deepEqual(report[0], { title: 'Nghe', objective: true, total: 3, answered: 1, correct: 1 });
    assert.deepEqual(report[2], { title: 'Viết', objective: false, total: 1, answered: 1, correct: 1 });
  }
});

test('enrichment preserves authored story and is idempotent', () => {
  const authored = { mission: 'Keep this story' };
  const pack = { level: 2, units: [{ title: 'Market', lessonIds: ['a', 'b'] }], lessons: { a: { title: 'A', story: authored }, b: { title: 'B' } } };
  Journey.enrich(pack);
  const first = JSON.stringify(pack);
  Journey.enrich(pack);
  assert.equal(pack.lessons.a.story, authored);
  assert.ok(pack.lessons.b.story.open.length);
  assert.equal(JSON.stringify(pack), first);
});
