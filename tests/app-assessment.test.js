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
const Journey = require('../dist/js/journey.js');
const RescueLearning = require('../dist/js/rescue-learning.js');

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

function packRestoreHarness() {
  const store = Store.createStore();
  const context = vm.createContext({ store,
    B: { Journey, Recall, ReviewLearning }, C: { items: { '你': { id: '你' } } },
    LEVELS: Journey.places.map(place => place.level), MAX_LEVEL: 9, loadedLevels: new Set(),
  });
  vm.runInContext(controllerBlock('  function neededLevels() {', '\n  const QB ='), context);
  return { context, store, needed: () => [...context.neededLevels()].sort((a, b) => a - b) };
}

test('pack restoration includes verified attempt-only vocabulary while ignoring unavailable evidence and synthetic items', () => {
  const h = packRestoreHarness();
  h.store.recordAttempt({ itemId: 'h9-story-1-阐述', skill: 'meaning', correct: true });
  assert.equal(h.store.allCards().length, 0);
  assert.equal(Object.keys(h.store.state.lessons).length, 0);
  assert.deepEqual(h.needed(), [9], 'a practice-only canonical ID restores its own HSK pack');
  h.context.loadedLevels.add(9);
  assert.deepEqual(h.needed(), [], 'already loaded packs are not fetched again');
  h.context.loadedLevels.clear();
  h.store.replaceState(Store.emptyState());
  h.store.recordAttempt({ itemId: '阐述', lessonId: 'h9-story-1', skill: 'meaning', correct: false });
  assert.deepEqual(h.needed(), [9], 'lesson metadata restores a Hanzi ID without downloading all levels');
  h.store.replaceState(Store.emptyState());
  for (const attempt of [
    { itemId: 'unknown-unverified', verified: false },
    { itemId: 'unknown-degraded', degraded: true },
    { itemId: '你' },
    { itemId: 'recall-杯' },
    { itemId: 'game-pairs-h9-1' },
    { itemId: 'game-listen-h9-1' },
  ]) h.store.recordAttempt({ skill: 'meaning', correct: true, ...attempt });
  assert.deepEqual(h.needed(), [], 'unverified/degraded answers and known independent registries do not trigger pack loading');
});

test('unknown raw Hanzi attempts restore missing vocabulary packs instead of silently losing known words', () => {
  const h = packRestoreHarness();
  h.store.recordAttempt({ itemId: '阐述', skill: 'meaning', correct: true });
  assert.deepEqual(h.needed(), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  h.context.loadedLevels.add(1); h.context.loadedLevels.add(6); h.context.loadedLevels.add(9);
  assert.deepEqual(h.needed(), [2, 3, 4, 5, 7, 8]);
});

function modalLifecycleHarness() {
  const calls = [], classes = new Set(), store = Store.createStore();
  const game = { phase: 'question', blocked: false };
  const document = { activeElement: null, body: { classList: {
    add(name) { calls.push('class:add:' + name); classes.add(name); },
    remove(name) { calls.push('class:remove:' + name); classes.delete(name); },
  } } };
  const target = (name) => ({
    getClientRects: () => [{}],
    focus() { calls.push(name + ':focus'); document.activeElement = this; },
  });
  const opener = target('opener'), pauseButton = target('pause'), modalQuestion = target('lesson-question'), fallback = target('fallback');
  document.activeElement = opener;
  document.contains = node => node === opener || node === modalQuestion;
  const tracked = (name, property, initial) => {
    let value = initial;
    return Object.defineProperty({}, property, {
      get: () => value,
      set(next) { value = next; calls.push(name + ':' + property + ':' + next); },
    });
  };
  const lessonEl = tracked('lesson', 'hidden', true), shell = tracked('shell', 'inert', false), bottomNav = tracked('nav', 'inert', false);
  const title = { textContent: '' }, closeButton = { setAttribute(name, value) { calls.push('close:' + name + ':' + value); } };
  const context = {
    run: null, curStep: null, curUi: null, store, document, lessonEl, shell, bottomNav,
    reviewGame: {
      suspend() {
        calls.push('game:suspend');
        assert.equal(context.run.opener, opener, 'capture the real opener before pausing can move focus');
        game.phase = 'paused'; game.blocked = true; pauseButton.focus();
      },
      release() {
        calls.push('game:release');
        assert.equal(lessonEl.hidden, true);
        assert.equal(shell.inert, false);
        assert.equal(bottomNav.inert, false);
        assert.equal(classes.has('noscroll'), false);
        game.blocked = false;
      },
      resume() { calls.push('game:resume'); game.phase = 'question'; },
    },
    $: selector => selector === '#closeLesson' ? closeButton : selector === '#lessonTitle' ? title : fallback,
    showStep() {
      calls.push('lesson:showStep');
      assert.equal(game.blocked, true);
      assert.equal(lessonEl.hidden, false);
      assert.equal(shell.inert, true);
      assert.equal(bottomNav.inert, true);
      modalQuestion.focus();
    },
    saveSession(advanced) { calls.push('lesson:save:' + advanced); },
    toast() { calls.push('toast'); },
    dispose() { calls.push('lesson:dispose'); context.curUi = null; },
    refresh() { calls.push('refresh'); assert.equal(game.blocked, false); },
  };
  vm.createContext(context);
  vm.runInContext(controllerBlock('  function openRun(cfg) {', '\n  function dispose() {'), context);
  return { context, calls, game, opener, document, lessonEl, shell, bottomNav, title };
}

test('shared lesson modal suspends rescue before hiding controls and restores the original opener without auto-resuming', () => {
  const h = modalLifecycleHarness();
  h.context.openRun({ kind: 'practice', title: 'Ôn từ', queue: [] });
  assert.equal(h.context.run.opener, h.opener);
  assert.equal(h.title.textContent, 'Ôn từ');
  assert.equal(h.game.phase, 'paused');
  assert.ok(h.calls.indexOf('game:suspend') < h.calls.indexOf('shell:inert:true'));
  assert.ok(h.calls.indexOf('shell:inert:true') < h.calls.indexOf('lesson:showStep'));
  h.context.closeRun();
  assert.equal(h.context.run, null);
  assert.equal(h.game.phase, 'paused', 'closing a modal does not start the timed obstacle without user input');
  assert.equal(h.document.activeElement, h.opener);
  assert.ok(h.calls.indexOf('lesson:dispose') < h.calls.indexOf('game:release'));
  assert.ok(h.calls.indexOf('shell:inert:false') < h.calls.indexOf('game:release'));
  assert.ok(h.calls.indexOf('nav:inert:false') < h.calls.indexOf('game:release'));
  assert.ok(h.calls.indexOf('game:release') < h.calls.indexOf('refresh'));
  assert.equal(h.calls.at(-1), 'opener:focus');
  assert.equal(h.calls.includes('game:resume'), false);
  const before = h.calls.length;
  h.context.closeRun();
  assert.equal(h.calls.length, before, 'closing an already closed modal is a no-op');
});

test('rescue suspension preserves unfinished lesson saving and avoids saving an already recorded feedback position twice', () => {
  for (const done of [false, true]) {
    const h = modalLifecycleHarness();
    h.context.openRun({ kind: 'lesson', lessonId: 'first', title: 'Chào hỏi', queue: [{ sid: 'one' }] });
    h.context.curUi = { done };
    h.context.closeRun({ silent: true });
    assert.equal(h.calls.filter(call => call === 'lesson:save:false').length, done ? 0 : 1);
    assert.equal(h.calls.includes('toast'), false);
    assert.equal(h.calls.filter(call => call === 'game:suspend').length, 1);
    assert.equal(h.calls.filter(call => call === 'game:release').length, 1);
    assert.equal(h.game.phase, 'paused');
    assert.equal(h.document.activeElement, h.opener);
  }
});

test('cloud restoration syncs the rescue lobby only after its missing curriculum pack has finished loading', async () => {
  const packContext = vm.createContext({ window: { BuzzPacks: [] } });
  vm.runInContext(read('dist/content/hsk9.js'), packContext);
  const pack = packContext.window.BuzzPacks[0], topic = pack.units[0];
  const store = Store.createStore();
  store.setProfile({ hskLevel: 9 });
  for (const id of topic.lessonIds) store.completeLesson(id, { score: 1, total: 1 });
  const content = { items: {}, lessons: {}, hskUnits: [], lessonOrder: [], stepById: {} };
  const calls = [], seenScopes = [];
  let releasePack;
  const packReady = new Promise(resolve => { releasePack = resolve; });
  const context = vm.createContext({ store, C: content,
    B: { Journey, Recall, ReviewLearning }, loadedLevels: new Set(),
    LEVELS: Journey.places.map(place => place.level), MAX_LEVEL: 9,
    ensurePack(level) { calls.push('request:' + level); return packReady; },
    reviewGame: { sync() {
      calls.push('rescue:sync');
      seenScopes.push(RescueLearning.gate(content, store.state).scopes.map(scope => scope.id));
    } },
    onboard: { hidden: true }, run: null,
    closeOnboarding() { assert.fail('already hidden onboarding must stay closed'); },
    refresh() { calls.push('refresh'); },
  });
  vm.runInContext([
    controllerBlock('  function mergePack(pack) {', '\n  (window.BuzzPacks'),
    controllerBlock('  function neededLevels() {', '\n  const QB ='),
    controllerBlock('  async function afterCloudChange() {', '\n  function cloudForm('),
  ].join('\n'), context);
  assert.equal(RescueLearning.gate(content, store.state).unlocked, false, 'saved completion alone cannot resolve an unloaded topic');
  const restoring = context.afterCloudChange();
  await Promise.resolve();
  assert.deepEqual(calls, ['request:9']);
  assert.equal(seenScopes.length, 0, 'the lobby must not sync against incomplete content');
  context.mergePack(pack);
  calls.push('pack:ready');
  releasePack(true);
  await restoring;
  assert.deepEqual(calls, ['request:9', 'pack:ready', 'rescue:sync', 'refresh']);
  assert.deepEqual(seenScopes, [['topic:' + topic.id]], 'the post-load sync must expose the completed remote topic');
});
