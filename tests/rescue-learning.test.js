const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const Rescue = require('../dist/js/rescue-learning.js');
const { createStore, emptyState } = require('../dist/js/store.js');
const SRS = require('../dist/js/srs.js');

function contentFixture() {
  return {
    items: {
      '你': { id: '你', hanzi: '你', pinyin: 'nǐ', vi: 'bạn', kind: 'char', lesson: 'first' },
      '好': { id: '好', hanzi: '好', pinyin: 'hǎo', vi: 'tốt, khoẻ', kind: 'char', lesson: 'first' },
      '你好': { id: '你好', hanzi: '你好', pinyin: 'nǐ hǎo', vi: 'xin chào', kind: 'word', lesson: 'first' },
      'unknown': { id: 'unknown', hanzi: '再见', pinyin: 'zàijiàn', vi: 'tạm biệt', kind: 'word', lesson: 'next' },
      'next-thanks': { id: 'next-thanks', hanzi: '谢谢', pinyin: 'xièxie', vi: 'cảm ơn', kind: 'word', lesson: 'next-dialogue' },
      'h9-known': { id: 'h9-known', hanzi: '界定', pinyin: 'jièdìng', vi: 'xác định phạm vi', kind: 'word', lesson: 'advanced', level: 9 },
      'h9-second': { id: 'h9-second', hanzi: '妥协', pinyin: 'tuǒxié', vi: 'thỏa hiệp', kind: 'word', lesson: 'advanced-discussion', level: 9 },
      'name': { id: 'name', hanzi: '小林', vi: 'Tiểu Lâm', kind: 'name', lesson: 'first' },
      'sound': { id: 'sound', hanzi: 'ā', vi: 'âm a', kind: 'phonetic', lesson: 'first' },
      'sentence': { id: 'sentence', hanzi: '你好吗？', vi: 'Bạn khoẻ không?', kind: 'sentence', lesson: 'first' },
    },
    lessons: {
      first: { id: 'first', level: 1, words: ['你', '好', '你好'] },
      'first-dialogue': { id: 'first-dialogue', level: 1, words: [] },
      next: { id: 'next', level: 1, words: ['unknown'] },
      'next-dialogue': { id: 'next-dialogue', level: 1, words: ['next-thanks'] },
      advanced: { id: 'advanced', level: 9, words: ['h9-known'] },
      'advanced-discussion': { id: 'advanced-discussion', level: 9, words: ['h9-second'] },
    },
    hskUnits: [
      { id: 'first-topic', title: 'Chào hỏi', level: 1, lessonIds: ['first', 'first-dialogue'] },
      { id: 'next-topic', title: 'Cảm ơn và tạm biệt', level: 1, lessonIds: ['next', 'next-dialogue'] },
      { id: 'advanced-topic', title: 'Đối thoại', level: 9, lessonIds: ['advanced', 'advanced-discussion'] },
    ],
    lessonOrder: ['first', 'first-dialogue', 'next', 'next-dialogue', 'advanced', 'advanced-discussion'],
  };
}
function fixture({ done = true } = {}) {
  let time = new Date(2026, 11, 8, 10).getTime();
  const now = () => time;
  const store = createStore({ now });
  store.setProfile({ name: 'Lan', hskLevel: 9 });
  const content = contentFixture();
  if (done) finishTopic(store, content, 'first-topic');
  const run = (options = {}) => Rescue.createRun(store, content, { now, random: () => 0.33, ...options });
  return { content, store, now, run, advance: ms => { time += ms; } };
}
function finishTopic(store, content, id) {
  for (const lessonId of content.hskUnits.find(unit => unit.id === id).lessonIds) store.completeLesson(lessonId, { score: 2, total: 3 });
}
function answer(run, index, selected, options) {
  assert.equal(run.begin(index), true);
  return run.answer(index, selected ?? run.questions[index].correct, options);
}

test('an untouched or merely opened lesson never unlocks a rescue topic', () => {
  const { content, store, run } = fixture({ done: false });
  store.setSession({ lessonId: 'first', index: 0 });
  store.setProfile({ placed: { 1: true } });
  store.stampGame(1, 'pairs');
  assert.equal(Rescue.gate(content, store.state).reason, 'locked');
  assert.deepEqual(Rescue.pool(content, store.state), []);
  assert.equal(run().questions.length, 0);
  assert.equal(run().summary().complete, false);
});

test('one complete curriculum topic unlocks its own words and characters, not another unfinished topic', () => {
  const { content, store } = fixture();
  const gate = Rescue.gate(content, store.state);
  assert.equal(gate.unlocked, true);
  assert.equal(gate.reason, 'topic');
  assert.deepEqual(gate.completedTopicTitles, ['Chào hỏi']);
  assert.deepEqual(gate.scopes.map(scope => scope.id), ['topic:first-topic']);
  assert.equal(gate.hsk1.complete, false);
  assert.equal(gate.hsk1.done, 2);
  assert.equal(gate.hsk1.total, 4);
  assert.deepEqual(Rescue.pool(content, store.state).map(word => word.id), ['你', '好', '你好']);
  assert.deepEqual(Rescue.pool(content, store.state, { scope: 'topic:next-topic' }), []);
  assert.deepEqual(Rescue.pool(content, store.state, { scope: 'all' }), []);
  assert.deepEqual(Rescue.pool(content, store.state, { scope: 'missing' }), []);
  finishTopic(store, content, 'advanced-topic');
  assert.deepEqual(Rescue.pool(content, store.state, { scope: 'topic:advanced-topic' }).map(word => word.id), ['h9-known', 'h9-second']);
});

test('one finished lesson, many reviewed words, placement and stamps cannot bypass the full-topic gate', () => {
  const { content, store, run } = fixture({ done: false });
  store.completeLesson('first', { score: 3, total: 3 });
  for (const id of ['你', '好', '你好', 'unknown', 'h9-known']) {
    store.recordAttempt({ itemId: id, skill: 'meaning', correct: true });
    store.gradeCard(id, 'meaning', 3);
  }
  store.setProfile({ placed: { 1: true, 9: true } });
  store.stampGame(1, 'pairs');
  const gate = Rescue.gate(content, store.state);
  assert.equal(gate.unlocked, false);
  assert.equal(gate.nearestTopic.id, 'first-topic');
  assert.equal(gate.nearestTopic.done, 1);
  assert.equal(gate.nearestTopic.total, 2);
  assert.deepEqual(Rescue.pool(content, store.state), []);
  assert.equal(run().questions.length, 0);
  assert.equal(run({ scope: 'topic:first-topic' }).questions.length, 0);
});

test('HSK 1 combined review appears only after every required HSK 1 lesson is done', () => {
  const { content, store, run } = fixture();
  assert.equal(run({ scope: 'hsk1' }).questions.length, 0);
  store.completeLesson('next', { score: 1, total: 1 });
  assert.equal(Rescue.gate(content, store.state).hsk1.complete, false);
  store.completeLesson('next-dialogue', { score: 1, total: 1 });
  const gate = Rescue.gate(content, store.state);
  assert.equal(gate.reason, 'hsk1');
  assert.equal(gate.hsk1.ready, true);
  assert.equal(gate.hsk1.done, 4);
  assert.equal(gate.hsk1.total, 4);
  assert.equal(gate.hsk1.complete, true);
  assert.deepEqual(gate.scopes.map(scope => scope.id), ['topic:first-topic', 'topic:next-topic', 'hsk1']);
  assert.equal(Rescue.pool(content, store.state, { scope: 'hsk1' }).length, 5);
});

test('missing or partial curriculum metadata cannot turn loaded lessons into a finished topic or full HSK 1', () => {
  const { content, store } = fixture();
  finishTopic(store, content, 'next-topic');
  const units = content.hskUnits;
  content.hskUnits = [];
  assert.equal(Rescue.gate(content, store.state).unlocked, false);
  assert.equal(Rescue.gate(content, store.state).hsk1.ready, false);
  content.hskUnits = [units[0]];
  let gate = Rescue.gate(content, store.state);
  assert.equal(gate.reason, 'topic', 'one genuine complete topic remains usable');
  assert.equal(gate.hsk1.complete, false, 'missing units must not shrink the full HSK 1 syllabus');
  assert.equal(gate.scopes.some(scope => scope.id === 'hsk1'), false);
  delete content.lessons['first-dialogue'];
  gate = Rescue.gate(content, store.state);
  assert.equal(gate.unlocked, false);
  assert.equal(gate.topics[0].total, 2);
  assert.equal(gate.topics[0].ready, false);
});

test('foundation, empty and phonetics-only units never unlock vocabulary rescue', () => {
  const { content, store } = fixture();
  content.hskUnits = [{ id: 'empty', level: 1, lessonIds: [] }];
  assert.equal(Rescue.gate(content, store.state).unlocked, false);
  content.hskUnits = [{ id: 'sounds', level: 1, lessonIds: ['first', 'first-dialogue'] }];
  content.lessons.first.foundation = true;
  assert.equal(Rescue.gate(content, store.state).unlocked, false);
  delete content.lessons.first.foundation;
  Object.values(content.items).forEach(item => { item.kind = 'phonetic'; });
  assert.equal(Rescue.gate(content, store.state).unlocked, false);
});

test('completed lesson word lists work without per-item lesson metadata and Hanzi is deduplicated', () => {
  const { content, store } = fixture();
  delete content.items['你'].lesson;
  content.items.copy = { ...content.items['好'], id: 'copy', hanzi: ' 好 ' };
  assert.deepEqual(Rescue.pool(content, store.state).map(word => word.id), ['你', '好', '你好']);
});

test('targets and distractors stay within the chosen finished topic even when other words are already known', () => {
  const { content, store, run } = fixture();
  finishTopic(store, content, 'next-topic');
  finishTopic(store, content, 'advanced-topic');
  store.recordAttempt({ itemId: 'unknown', skill: 'meaning', correct: true });
  store.gradeCard('h9-known', 'meaning', 3);
  const before = JSON.stringify(content);
  const game = run({ scope: 'topic:first-topic', count: 8 });
  const known = Rescue.pool(content, store.state, { scope: 'topic:first-topic' }), meanings = new Set(known.map(word => word.vi));
  assert.equal(game.questions.length, 8);
  assert.equal(new Set(game.questions.map(question => question.id)).size, 8);
  for (const question of game.questions) {
    assert.ok(known.some(word => word.id === question.itemId));
    assert.equal(question.options.length, 3);
    assert.equal(new Set(question.options).size, question.options.length);
    assert.ok(question.options.every(option => meanings.has(option)));
    assert.ok(question.options.includes(question.correct));
    assert.ok(question.hanzi && question.pinyin && question.vi && question.prompt && question.explain);
  }
  const second = run({ scope: 'topic:next-topic', count: 8 });
  assert.ok(second.questions.every(question => ['unknown', 'next-thanks'].includes(question.itemId)));
  assert.ok(second.questions.every(question => question.options.every(option => ['tạm biệt', 'cảm ơn'].includes(option))));
  const combined = run({ scope: 'hsk1', count: 20 });
  assert.ok(combined.questions.every(question => question.level === 1));
  assert.ok(combined.questions.every(question => !question.options.includes('xác định phạm vi')));
  assert.equal(JSON.stringify(content), before);
});

test('a finished topic with a small pool uses two choices and never borrows a distractor from another topic', () => {
  const { content, store, run } = fixture();
  const second = content.items['好'];
  delete content.items['好']; delete content.items['你好'];
  assert.equal(run().questions.length, 0);
  assert.equal(Rescue.gate(content, store.state).unlocked, true);
  content.items['好'] = second;
  assert.ok(run().questions.every(question => question.options.length === 2));
  content.items['好'].vi = ' BẠN ';
  assert.equal(run().questions.length, 0, 'equivalent labels are one meaning');
});

test('punctuation variants and overlapping listed synonyms never compete as answers', () => {
  const { content, store, run } = fixture();
  content.items['你'].vi = 'xin chào.';
  content.items['好'].vi = '“Xin chào” (lời chào)';
  assert.equal(Rescue.canPlay(Rescue.pool(content, store.state)), false);
  assert.equal(run().questions.length, 0);
  content.items['好'].vi = 'xin chào; chào bạn';
  assert.equal(Rescue.canPlay(Rescue.pool(content, store.state)), false);
  content.items['好'].vi = 'tốt; khoẻ';
  content.items['你好'].vi = 'khoẻ';
  const game = run({ count: 12 });
  assert.equal(Rescue.canPlay(game.pool), true);
  assert.equal(game.questions.length, 12);
  assert.ok(game.questions.every(question => !(question.options.includes('tốt; khoẻ') && question.options.includes('khoẻ'))));
  assert.ok(game.questions.every(question => question.options.length >= 2));
});

test('a first correct response awards canonical meaning XP and schedules one real review', () => {
  const { store, run, advance } = fixture();
  const game = run({ count: 3 }), question = game.questions[0];
  assert.equal(game.begin(0), true);
  advance(2500);
  const result = game.answer(0, question.correct);
  assert.equal(result.accepted, true);
  assert.equal(result.correct, true);
  assert.equal(result.xp, 10);
  assert.equal(store.getCard(question.itemId, 'meaning').reps, 1);
  const attempt = store.state.attempts.at(-1);
  assert.equal(attempt.itemId, question.itemId);
  assert.equal(attempt.skill, 'meaning');
  assert.equal(attempt.mode, 'rescue');
  assert.equal(attempt.responseMs, 2500);
  assert.equal(attempt.verified, true);
  assert.equal(attempt.stage, null);
});

test('the game clock can exclude paused time while invalid elapsed overrides fall back safely', () => {
  const { store, run, advance } = fixture();
  const game = run({ count: 3 });
  game.begin(0); advance(62000);
  game.answer(0, game.questions[0].correct, { responseMs: 2000 });
  assert.equal(store.state.attempts.at(-1).responseMs, 2000);
  game.begin(1); advance(1250);
  game.answer(1, game.questions[1].correct, { responseMs: -1 });
  assert.equal(store.state.attempts.at(-1).responseMs, 1250);
  game.begin(2); advance(750);
  game.answer(2, game.questions[2].correct, { responseMs: Infinity });
  assert.equal(store.state.attempts.at(-1).responseMs, 750);
});

test('wrong first choice schedules tomorrow and a repeated correct word cannot rewrite it', () => {
  const { store, now, run } = fixture();
  const game = run({ count: 8 }), question = game.questions[0];
  const result = answer(game, 0, question.options.find(option => option !== question.correct));
  assert.equal(result.correct, false);
  assert.equal(result.xp, 0);
  assert.equal(result.scheduled, true);
  const original = { ...store.getCard(question.itemId, 'meaning') };
  assert.equal(original.dueAt, SRS.startOfNextDay(now()));
  const repeat = game.questions.findIndex((item, i) => i > 0 && item.itemId === question.itemId);
  const correction = answer(game, repeat);
  assert.equal(correction.retry, true);
  assert.equal(correction.xp, 0);
  assert.deepEqual(store.getCard(question.itemId, 'meaning'), original);
  assert.equal(store.state.attempts.at(-1).stage, 'game-practice');
  assert.deepEqual(game.summary().reviewIds, [question.itemId]);
});

test('timeouts do not create a failed learning grade, XP, SRS card or independent accuracy sample', () => {
  const { store, run } = fixture();
  const game = run(), question = game.questions[0];
  const result = answer(game, 0, null, { timedOut: true });
  assert.equal(result.timedOut, true);
  assert.equal(result.grade, null);
  assert.equal(result.xp, 0);
  assert.equal(store.getCard(question.itemId, 'meaning'), null);
  assert.equal(store.state.attempts.at(-1).verified, false);
  assert.equal(store.state.attempts.at(-1).stage, 'game-practice');
  assert.equal(store.stats().skills.read.n, 0);
  assert.equal(game.summary().timeouts, 1);
  assert.equal(game.summary().mistakes[0].timedOut, true);
  assert.deepEqual(game.summary().scheduledIds, []);
});

test('an early replay is practice only; a real wrong early answer can shorten its schedule', () => {
  const { store, run, now } = fixture();
  const first = run({ count: 3 });
  first.questions.forEach((_, index) => answer(first, index));
  assert.equal(store.stats().totalXp, 30);
  assert.equal(store.stats().skills.read.n, 3);
  const original = JSON.stringify(store.state.cards);
  const replay = run({ count: 3 });
  replay.questions.forEach((_, index) => answer(replay, index));
  assert.equal(replay.summary().xp, 0);
  assert.equal(store.stats().skills.read.n, 3);
  assert.equal(JSON.stringify(store.state.cards), original);
  const wrong = run({ count: 1 }), question = wrong.questions[0];
  answer(wrong, 0, question.options.find(option => option !== question.correct));
  assert.equal(store.getCard(question.itemId, 'meaning').dueAt, SRS.startOfNextDay(now()));
  assert.equal(store.stats().skills.read.n, 3);
});

test('answer controls reject pre-begin, invalid choices, duplicate taps and begin resets', () => {
  const { store, run } = fixture();
  const game = run(), question = game.questions[0];
  assert.equal(game.answer(0, question.correct).accepted, false);
  assert.equal(game.begin(-1), false);
  assert.equal(game.begin(0), true);
  assert.equal(game.begin(0), false);
  assert.equal(game.answer(0, 'a word outside the choices').accepted, false);
  assert.equal(game.answer(0, question.correct).accepted, true);
  assert.equal(game.answer(0, question.correct).accepted, false);
  assert.equal(store.state.attempts.length, 1);
});

test('closing, changing account and resetting anonymous progress invalidate pending answers', () => {
  const { content, store, run } = fixture();
  const closed = run(); closed.begin(0); closed.close();
  assert.equal(closed.answer(0, closed.questions[0].correct).accepted, false);
  const changed = run(); changed.begin(0); store.setOwner('another-user');
  assert.equal(changed.answer(0, changed.questions[0].correct).accepted, false);
  const anonymous = createStore();
  finishTopic(anonymous, content, 'first-topic');
  const reset = Rescue.createRun(anonymous, content); reset.begin(0); anonymous.reset();
  assert.equal(reset.answer(0, reset.questions[0].correct).accepted, false);
  assert.equal(anonymous.state.attempts.length, 0);
});

test('replacing same-owner progress also invalidates a question with now-unknown distractors', () => {
  const { store, run } = fixture();
  const game = run({ count: 3 }), question = game.questions[0];
  game.begin(0);
  const state = emptyState();
  state.profile = { ...store.state.profile };
  state.attempts = [{ itemId: question.itemId, skill: 'meaning', verified: true, correct: true }];
  store.replaceState(state);
  assert.equal(game.answer(0, question.correct).accepted, false);
  assert.equal(store.state.attempts.length, 1);
  assert.equal(store.getCard(question.itemId, 'meaning'), null);
});

test('a pending run cannot continue when its selected topic becomes incomplete, even if every word has reviewed cards', () => {
  const { content, store, run } = fixture();
  finishTopic(store, content, 'next-topic');
  for (const id of ['你', '好', '你好']) store.gradeCard(id, 'meaning', 3);
  const game = run({ scope: 'topic:first-topic' });
  game.begin(0);
  const state = JSON.parse(JSON.stringify(store.state));
  state.lessons['first-dialogue'].status = 'in-progress';
  store.replaceState(state);
  assert.equal(Rescue.gate(content, store.state).unlocked, true, 'the other completed topic remains available');
  assert.equal(game.answer(0, game.questions[0].correct).accepted, false, 'the run cannot silently switch to that other topic');
  assert.equal(game.begin(1), false);
  assert.deepEqual(Rescue.pool(content, store.state, { scope: 'topic:first-topic' }), []);
});

test('completed-topic access survives the 3000-attempt cap and cloud cards prevent stale XP awards', () => {
  const { content, store, now, run } = fixture();
  store.recordAttempt({ itemId: '你', skill: 'meaning', verified: true, correct: true });
  store.gradeCard('你', 'meaning', 3);
  store.gradeCard('好', 'meaning', 3);
  for (let i = 0; i < 3000; i++) store.recordAttempt({ itemId: 'sound', skill: 'tone', correct: true });
  assert.equal(store.state.attempts.length, 3000);
  assert.equal(store.state.attempts.some(attempt => attempt.itemId === '你'), false);
  assert.deepEqual(Rescue.pool(content, store.state).map(word => word.id), ['你', '好', '你好']);
  const game = run({ count: 1 }); game.begin(0);
  const question = game.questions[0], remote = emptyState();
  remote.cards[question.itemId + ':meaning'] = SRS.review(SRS.newCard(question.itemId, 'meaning', now() + 1000), 3, now() + 1000);
  store.mergeIn(remote);
  assert.equal(game.answer(0, question.correct).xp, 0);
  assert.equal(store.state.attempts.at(-1).stage, 'game-practice');
});

test('summary distinguishes unfinished, complete and optional review without mutating its records', () => {
  const { run } = fixture();
  const game = run({ count: 3 });
  answer(game, 0);
  answer(game, 1, game.questions[1].options.find(option => option !== game.questions[1].correct));
  let summary = game.summary();
  assert.equal(summary.total, 3);
  assert.equal(summary.answered, 2);
  assert.equal(summary.correct, 1);
  assert.equal(summary.xp, 10);
  assert.equal(summary.complete, false);
  summary.mistakes[0].options.length = 0;
  assert.ok(game.summary().mistakes[0].options.length > 0);
  answer(game, 2);
  summary = game.summary();
  assert.equal(summary.complete, true);
  assert.equal(summary.correct, 2);
});

test('browser export and every real HSK 1–9 unit unlock only its own completed-topic vocabulary', () => {
  const context = { window: { BuzzPacks: [] } };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../dist/js/content.js'), 'utf8'), context);
  const base = context.window.Buzz.Content;
  for (let level = 1; level <= 9; level++) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, `../dist/content/hsk${level}.js`), 'utf8'), context);
    const pack = context.window.BuzzPacks.at(-1);
    const content = { items: { ...pack.items, ...base.items }, lessons: { ...base.lessons, ...pack.lessons },
      hskUnits: pack.units, lessonOrder: pack.units.flatMap(unit => unit.lessonIds) };
    for (const unit of pack.units) {
      const store = createStore();
      finishTopic(store, content, unit.id);
      const scope = 'topic:' + unit.id;
      assert.deepEqual(Rescue.gate(content, store.state).scopes.map(value => value.id), [scope], `only completed ${unit.id} unlocks`);
      const game = Rescue.createRun(store, content, { scope });
      const meanings = new Set(game.pool.map(word => word.vi));
      assert.equal(game.questions.length, 8, `${unit.id} produces a playable scoped run`);
      assert.ok(game.questions.every(question => question.options.every(option => meanings.has(option))));
    }
    if (level === 1) {
      const store = createStore();
      pack.units.forEach(unit => finishTopic(store, content, unit.id));
      assert.equal(Rescue.gate(content, store.state).hsk1.total, 66, 'HSK 1 includes 3 base + 63 pack lessons');
      assert.equal(Rescue.gate(content, store.state).reason, 'hsk1');
    }
  }
  const browser = {};
  vm.createContext(browser);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../dist/js/rescue-learning.js'), 'utf8'), browser);
  assert.equal(typeof browser.Buzz.RescueLearning.createRun, 'function');
  assert.equal(typeof browser.Buzz.RescueLearning.gate, 'function');
});
