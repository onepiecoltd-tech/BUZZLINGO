const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Store = require('../dist/js/store.js');
const SRS = require('../dist/js/srs.js');
const Assessment = require('../dist/js/assessment.js');
const Recall = require('../dist/js/recall.js');
const ReviewLearning = require('../dist/js/review-learning.js');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const appSource = read('dist/js/app.js');
function controllerBlock(start, end) {
  const from = appSource.indexOf(start), to = appSource.indexOf(end, from);
  assert.ok(from >= 0 && to > from, `app controller block ${start} must exist`);
  return appSource.slice(from, to);
}
// Execute the actual app controller, not a reimplementation of its decisions.
// Browser startup/layout are replaced here; Store, SRS and Assessment are real.
const controllerSource = [
  controllerBlock('  function scoreResult(', '\n  function finishStep('),
  controllerBlock('  function finishStep(', '\n  btn.onclick ='),
  controllerBlock('  function complete() {', '\n  function completeAssessment('),
].join('\n');

function harness(kind = 'checkpoint', count = 10) {
  let now = new Date(2026, 11, 8, 10).getTime();
  const memory = new Map();
  const storage = { getItem: key => memory.get(key) ?? null, setItem: (key, value) => memory.set(key, value), removeItem: key => memory.delete(key) };
  const store = Store.createStore({ storage, now: () => now });
  store.setProfile({ name: 'Lan' });
  const node = () => ({ focus() {}, style: {}, setAttribute() {} });
  const fixedNodes = new Map([['lessonCount', node()]]), rendered = new Map();
  let html = '';
  const stage = {
    set innerHTML(value) {
      html = value; rendered.clear();
      for (const [, id] of value.matchAll(/\bid="([^"]+)"/g)) rendered.set(id, node());
    },
    get innerHTML() { return html; },
    querySelector(selector) { return selector.startsWith('#') ? rendered.get(selector.slice(1)) || null : null; },
  };
  const calls = { retry: [], savedSession: 0, footer: [] };
  const run = {
    kind, unit: { id: 'test-unit', title: 'Chào hỏi' }, level: 1,
    queue: Array.from({ length: count }, (_, i) => ({ sid: `test-${i}` })),
    results: [], xp: 0, index: 0, returnScreen: 'path',
  };
  const context = {
    run, store, SRS, C: { lessons: {}, skillLabels: { audio: 'Nghe', meaning: 'Nhớ nghĩa' } },
    B: { Assessment, Recall, ReviewLearning, Street: { stops: [], chapterFor: () => null } },
    R: {}, cloud: null, curStep: null, stage, btn: node(), bar: { style: {}, parentElement: node() },
    Date: class extends Date { static now() { return now; } },
    $: (selector, root) => root === stage ? stage.querySelector(selector) : rendered.get(selector.slice(1)) || fixedNodes.get(selector.slice(1)) || null,
    esc: value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    zhAttr: () => '', dispose() {}, setTimeout: () => 0,
    profile: () => store.state.profile || {}, MAX_LEVEL: 9,
    ensurePack: () => Promise.resolve(true), refresh() {},
    saveSession() { calls.savedSession++; },
    setFooter(mode) { calls.footer.push(mode); },
    dailyPlan: () => ({ done: false, attempts: store.stats().today.attempts, target: 16 }),
    clearWorkshopDraft() {}, nextLessonId: () => null,
    closeRun() { context.run = null; }, show() {},
    startCheckpoint(unit) { calls.retry.push({ kind: 'checkpoint', unit }); },
    startPlacement(level) { calls.retry.push({ kind: 'placement', level }); },
  };
  vm.createContext(context);
  vm.runInContext(controllerSource, context);
  function answer(index, result, extraEntry = {}) {
    now++;
    run.index = index;
    const step = { id: `test-${index}`, type: 'choice', skill: 'audio', itemId: `item-${index}`, title: 'Nghe câu', options: [['你好'], ['再见']], answer: 0 };
    const ui = { done: false, t0: now - 100 };
    context.finishStep(step, { ...run.queue[index], ...extraEntry }, { answer: '你好', ...result }, ui);
    return { step, ui };
  }
  return { context, run, store, stage, calls, answer, node: id => rendered.get(id), complete: () => context.complete() };
}

test('app controller records degraded audio honestly without XP or SRS and ignores duplicate callbacks', () => {
  const h = harness('review', 1);
  const { step, ui } = h.answer(0, { correct: true, degraded: true });
  h.context.finishStep(step, h.run.queue[0], { correct: true, degraded: true }, ui);
  assert.equal(h.store.state.attempts.length, 1);
  assert.equal(h.store.state.attempts[0].degraded, true);
  assert.equal(h.store.state.attempts[0].xp, 0);
  assert.equal(h.store.getCard(step.itemId, step.skill), null);
  assert.equal(h.store.stats().skills.listen.n, 0);
  assert.equal(h.run.xp, 0);
  assert.equal(h.run.results[0].degraded, true);
});

test('app controller skips unavailable audio without recording a response but schedules valid listening', () => {
  const skipped = harness('review', 1);
  skipped.answer(0, { skipped: true });
  assert.equal(skipped.store.state.attempts.length, 0);
  assert.equal(skipped.store.allCards().length, 0);
  assert.equal(skipped.run.results[0].skipped, true);
  assert.equal(skipped.run.xp, 0);

  const heard = harness('review', 1);
  const { step } = heard.answer(0, { correct: true, verified: true });
  assert.equal(heard.store.state.attempts.length, 1);
  assert.equal(heard.store.state.attempts[0].degraded, false);
  assert.equal(heard.store.stats().skills.listen.n, 1);
  assert.equal(heard.store.getCard(step.itemId, step.skill).reps, 1);
  assert.equal(heard.run.xp, 10);
});

test('game corrections and early replays remain assisted practice without XP, schedule changes or skill inflation', () => {
  for (const id of ['game-talk-h1-1', 'game-pairs-h1-1', 'game-listen-h1-1']) {
    for (const flags of [{ noReward: true, noSchedule: true }, { noSchedule: true }, {}]) {
      const h = harness('practice', 1), item = ReviewLearning.get(id);
      const encounter = ReviewLearning.createEncounter(h.store, item.level, item.mission, { now: () => h.context.Date.now() });
      if (item.mission === 'listen') encounter.markHeard(id);
      const first = encounter.answer(id, flags.noSchedule ? item.options.find(value => value !== item.correct) : item.correct);
      assert.equal(first.accepted, true);
      const beforeCard = JSON.stringify(h.store.getCard(id, item.skill));
      const beforeSkills = JSON.stringify(h.store.stats().skills);
      const beforeXp = h.store.stats().totalXp;
      const step = ReviewLearning.question(id);
      Object.assign(h.run, flags, { queue: [{ sid: step.id }] });
      h.context.finishStep(step, h.run.queue[0], { correct: true, answer: item.correct }, { done: false, t0: h.context.Date.now() });
      const correction = h.store.state.attempts.at(-1);
      assert.equal(h.store.state.attempts.length, 2);
      assert.equal(correction.stage, flags.noSchedule ? 'game-assisted' : 'game-practice');
      assert.equal(correction.xp, 0);
      assert.equal(correction.retry, false, 'a new correction session still has a first attempt');
      assert.equal(h.run.xp, 0);
      assert.equal(h.store.stats().totalXp, beforeXp);
      assert.equal(JSON.stringify(h.store.stats().skills), beforeSkills);
      assert.equal(JSON.stringify(h.store.getCard(id, item.skill)), beforeCard);
    }
  }
});

test('a fresh independent game question in the shared runner still creates valid learning evidence', () => {
  const h = harness('practice', 1), item = ReviewLearning.get('game-talk-h1-1');
  const step = ReviewLearning.question(item.id);
  h.run.queue = [{ sid: step.id }];
  h.context.finishStep(step, h.run.queue[0], { correct: true, answer: item.correct }, { done: false, t0: h.context.Date.now() });
  assert.equal(h.store.state.attempts[0].stage, null);
  assert.equal(h.store.stats().skills.read.n, 1);
  assert.equal(h.run.xp, 10);
  assert.equal(h.store.getCard(item.id, item.skill).reps, 1);
});

test('checkpoint and placement runtime never grant a pass when high-scoring answers omit valid listening', () => {
  for (const kind of ['checkpoint', 'placement']) {
    for (const invalid of [{ skipped: true }, { correct: true, degraded: true }, { correct: true, verified: false }, null]) {
      const h = harness(kind);
      for (let i = 0; i < 9; i++) h.answer(i, { correct: true });
      if (invalid) h.answer(9, invalid);
      h.complete();
      assert.equal(h.store.state.lessons['test-unit:check'], undefined);
      assert.equal(h.store.state.profile.placed?.[1], undefined);
      assert.match(h.stage.innerHTML, /Bài kiểm tra chưa đủ dữ liệu/);
      assert.match(h.stage.innerHTML, /9\/10 câu có đủ dữ liệu/);
      assert.match(h.stage.innerHTML, /<strong>9\/10<\/strong>/);
      assert.doesNotMatch(h.stage.innerHTML, /Rất vững|✓ Đạt kiểm tra|✓ Bạn đã đạt/);
      assert.ok(h.node('retryAssessment'));
      h.node('retryAssessment').onclick();
      assert.equal(h.calls.retry.length, 1);
      assert.equal(h.calls.retry[0].kind, kind);
      if (kind === 'checkpoint') assert.equal(h.calls.retry[0].unit.id, 'test-unit');
      else assert.equal(h.calls.retry[0].level, 1);
    }
  }
});

test('fully completed checks still grant passes at 80 percent and save the whole question count', () => {
  for (const kind of ['checkpoint', 'placement']) {
    const h = harness(kind);
    for (let i = 0; i < 10; i++) h.answer(i, { correct: i < 8 });
    h.complete();
    assert.doesNotMatch(h.stage.innerHTML, /Bài kiểm tra chưa đủ dữ liệu/);
    assert.match(h.stage.innerHTML, /<strong>8\/10<\/strong>/);
    assert.equal(h.node('retryAssessment'), undefined);
    if (kind === 'checkpoint') {
      assert.equal(h.store.state.lessons['test-unit:check'].status, 'done');
      assert.equal(h.store.state.lessons['test-unit:check'].lastScore, 8);
      assert.equal(h.store.state.lessons['test-unit:check'].total, 10);
    } else assert.equal(h.store.state.profile.placed[1], true);
  }
});

test('browser scripts initialize assessment and game learning dependencies before the app controller', () => {
  const scripts = [...read('dist/index.html').matchAll(/<script src="([^"]+)"[^>]*><\/script>/g)].map(match => match[1]);
  const selected = new Set(['js/srs.js', 'js/store.js', 'js/content.js', 'js/qbank.js', 'js/recall-data.js', 'js/recall.js', 'js/review-learning.js', 'js/assessment.js']);
  const window = {}, context = vm.createContext({ window, self: window });
  for (const file of scripts.slice(0, scripts.indexOf('js/app.js'))) {
    if (selected.has(file)) vm.runInContext(read('dist/' + file), context);
  }
  assert.equal(window.Buzz.Assessment.evaluate([{ sid: 'one', correct: true }], ['one']).passed, true);
  assert.equal(window.Buzz.Recall.words.size, 27);
  assert.equal(typeof window.Buzz.ReviewLearning.question, 'function');
  assert.equal(typeof window.Buzz.Store.createStore, 'function');
});
