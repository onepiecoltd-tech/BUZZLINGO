const test = require('node:test');
const assert = require('node:assert/strict');
const Game = require('../dist/js/rescue-game.js');
const { createStore, emptyState } = require('../dist/js/store.js');
const flushPromises = () => new Promise(resolve => setImmediate(resolve));

// Exercise the real mounted controller, real gameplay clock, real learning
// records and real Store. This DOM double supplies events/layout-independent
// elements only; visual layout is checked in a browser.
function harness({ learned = true } = {}) {
  let time = 0, nextFrame = 0;
  const frames = new Map(), images = [], events = new Map();
  const doc = {
    nodes: new Map(), hidden: false,
    getElementById(id) { return this.nodes.get(id); },
    createElement(tag) { return new Element(tag); },
    addEventListener(type, listener) { const list = events.get(type) || []; list.push(listener); events.set(type, list); },
  };
  class Element {
    constructor(tag = 'div') {
      this.tagName = tag; this.children = []; this.parentNode = null; this.dataset = {};
      this.attrs = {}; this.disabled = false; this.hidden = false; this.inert = false;
      this.className = ''; this._text = ''; this.value = '';
      this.style = { values: {}, setProperty(name, value) { this.values[name] = value; } };
      this.classList = { toggle: (name, enabled) => {
        const classes = new Set(this.className.split(' ').filter(Boolean));
        if (enabled) classes.add(name); else classes.delete(name);
        this.className = [...classes].join(' ');
      } };
    }
    get textContent() { return this._text + this.children.map(child => child.textContent).join(''); }
    set textContent(value) { this.replaceChildren(); this._text = String(value); }
    appendChild(node) { node.parentNode = this; this.children.push(node); return node; }
    replaceChildren(...nodes) {
      this.children.forEach(node => { node.parentNode = null; }); this.children = []; this._text = '';
      nodes.forEach(node => this.appendChild(node));
    }
    setAttribute(name, value) { this.attrs[name] = String(value); }
    getAttribute(name) { return this.attrs[name]; }
    focus() { doc.activeElement = this; }
    scrollIntoView() {}
    click() { if (!this.disabled) return this.onclick?.(); }
    closest() { return null; }
    querySelectorAll(selector) {
      const matches = node => selector === 'button' ? node.tagName === 'button'
        : selector === '[data-rescue-avatar]' ? 'rescueAvatar' in node.dataset : false;
      return this.children.flatMap(node => [...(matches(node) ? [node] : []), ...node.querySelectorAll(selector)]);
    }
  }
  doc.defaultView = {
    performance: { now: () => time },
    requestAnimationFrame(callback) { const id = ++nextFrame; frames.set(id, callback); return id; },
    cancelAnimationFrame(id) { frames.delete(id); },
    Image: class { constructor() { images.push(this); } },
  };
  const add = (id, tag = 'div', parent = null) => {
    const node = new Element(tag); node.id = id; doc.nodes.set(id, node); parent?.appendChild(node); return node;
  };
  const host = add('reviewGame');
  for (const id of ['rescueStatus', 'rescueHeroSprite', 'rescueFriendSprite', 'rescueMission', 'rescueFriendLabel',
    'rescueStage', 'rescuePoolBadge', 'rescuePoolNote', 'rescueWordPreview', 'rescueLobby', 'rescuePlay',
    'rescueSummary', 'rescueOverlay', 'rescueHearts', 'rescueRoute', 'rescueScore', 'rescueFeedback',
    'rescueSceneHint', 'rescueQuestion', 'rescueQuestionLabel', 'rescueObstacleLabel', 'rescueAnswers',
    'rescueFeedbackTitle', 'rescueFeedbackWord', 'rescueFeedbackMeaning', 'rescueFeedbackNote',
    'rescueTime', 'rescueTimeFill', 'rescueTimer']) add(id, 'div', host);
  for (const id of ['rescueStart', 'rescueLearn', 'rescueRetryArt', 'rescuePause', 'rescueResume', 'rescueExit', 'rescueNext']) add(id, 'button', host);
  add('rescueLevel', 'select', host);
  add('rescuePace', 'select', host).value = 'normal';
  for (const name of ['blu', 'bap']) {
    const node = new Element('button'); node.dataset.rescueAvatar = name; host.appendChild(node);
  }
  const content = {
    items: {
      '你': { id: '你', hanzi: '你', pinyin: 'nǐ', vi: 'bạn', kind: 'char', lesson: 'first' },
      '好': { id: '好', hanzi: '好', pinyin: 'hǎo', vi: 'tốt', kind: 'char', lesson: 'first' },
      '你好': { id: '你好', hanzi: '你好', pinyin: 'nǐ hǎo', vi: 'xin chào', kind: 'word', lesson: 'first' },
      'unknown': { id: 'unknown', hanzi: '再见', pinyin: 'zàijiàn', vi: 'tạm biệt', kind: 'word', lesson: 'next' },
      'next-known': { id: 'next-known', hanzi: '谢谢', pinyin: 'xièxie', vi: 'cảm ơn', kind: 'word', lesson: 'next' },
    },
    lessons: {
      first: { id: 'first', level: 1, words: ['你', '好', '你好'] },
      'first-dialogue': { id: 'first-dialogue', level: 1, words: [] },
      next: { id: 'next', level: 1, words: ['unknown', 'next-known'] },
      'next-dialogue': { id: 'next-dialogue', level: 1, words: [] },
    },
    hskUnits: [
      { id: 'first-topic', level: 1, title: 'Chào hỏi', lessonIds: ['first', 'first-dialogue'] },
      { id: 'next-topic', level: 1, title: 'Chia tay', lessonIds: ['next', 'next-dialogue'] },
    ],
    lessonOrder: ['first', 'first-dialogue', 'next', 'next-dialogue'],
  };
  const store = createStore({ now: () => 1000000 + time });
  store.setProfile({ name: 'Lan', hskLevel: 1 });
  if (learned) {
    store.completeLesson('first', { score: 3, total: 3 });
    store.completeLesson('first-dialogue', { score: 1, total: 1 });
  }
  let learningOpened = 0;
  const game = Game.mount(doc, store, content, { onLearn() { learningOpened++; } });
  store.subscribe(() => game.sync());
  const el = id => doc.getElementById(id);
  const correctButton = () => el('rescueAnswers').children.find(node =>
    node.children.at(-1)?.textContent === Object.values(content.items).find(item => item.hanzi === el('rescueQuestion').textContent)?.vi);
  function event(type, patch = {}) {
    const value = { preventDefault() {}, target: host, ...patch };
    for (const listener of events.get(type) || []) listener(value);
  }
  function frame(at) {
    time = at;
    const scheduled = [...frames.values()]; frames.clear();
    scheduled.forEach(callback => callback(time));
  }
  async function loaded() {
    images.forEach(image => image.onload?.());
    await flushPromises();
  }
  return { game, store, doc, host, el, images, frames, content, event, frame, loaded, correctButton,
    setTime(at) { time = at; }, phase: () => host.dataset.phase,
    get learningOpened() { return learningOpened; } };
}

test('a completed topic and both full-body images must be ready before starting', async () => {
  const h = harness(); h.game.enter();
  assert.equal(h.el('rescueStart').disabled, true);
  h.el('rescueStart').onclick();
  assert.equal(h.phase(), 'ready');
  assert.equal(h.frames.size, 0);
  h.images[0].onload(); await flushPromises();
  assert.equal(h.el('rescueStart').disabled, true);
  h.images[1].onload(); await flushPromises();
  assert.equal(h.el('rescueStart').disabled, false);
  h.el('rescueStart').click();
  assert.equal(h.phase(), 'question');
  assert.equal(h.frames.size, 1);
  h.game.leave();

  const empty = harness({ learned: false }); empty.game.enter(); await empty.loaded();
  assert.equal(empty.el('rescueStart').disabled, true);
  assert.equal(empty.el('rescueLearn').hidden, false);
  empty.el('rescueLearn').click();
  assert.equal(empty.learningOpened, 1);
  assert.equal(empty.store.state.attempts.length, 0);
  empty.game.leave();
});

test('many studied words in a partial topic stay locked until every lesson in the topic is complete', async () => {
  const h = harness({ learned: false });
  h.store.completeLesson('first', { score: 3, total: 3 });
  for (const itemId of Object.keys(h.content.items))
    h.store.recordAttempt({ itemId, skill: 'meaning', correct: true, verified: true });
  h.game.enter(); await h.loaded();
  assert.equal(h.el('rescuePoolBadge').textContent, 'Chưa mở khóa');
  assert.equal(h.el('rescueStart').disabled, true);
  assert.equal(h.el('rescueLearn').hidden, false);
  assert.match(h.el('rescuePoolNote').textContent, /chuyên đề/);
  assert.ok(!h.el('rescueLevel').children.some(option => ['topic:first-topic', 'hsk1'].includes(option.value)));
  h.el('rescueStart').onclick();
  assert.equal(h.phase(), 'ready', 'direct button handlers cannot bypass the completion gate');
  assert.equal(h.frames.size, 0);
  h.store.completeLesson('first-dialogue', { score: 1, total: 1 });
  assert.equal(h.el('rescueStart').disabled, false, 'Store sync unlocks the completed topic immediately');
  assert.equal(h.el('rescueLearn').hidden, true);
  assert.equal(h.el('rescueLevel').value, 'topic:first-topic');
  assert.match(h.el('rescuePoolBadge').textContent, /^3 từ/);
  assert.ok(!h.el('rescueLevel').children.some(option => option.value === 'hsk1'), 'one finished topic is not all of HSK 1');
  h.el('rescueStart').click();
  assert.equal(h.phase(), 'question');
  h.game.leave();
});

test('placement, selected HSK level and old game stamps do not substitute for finishing a topic', async () => {
  const h = harness({ learned: false });
  h.store.setProfile({ hskLevel: 9, placed: { 1: true } });
  h.store.stampGame(1, 'pairs');
  for (const itemId of ['你', '好', '你好'])
    h.store.recordAttempt({ itemId, skill: 'meaning', correct: true, verified: true });
  h.game.enter(); await h.loaded();
  assert.equal(h.el('rescuePoolBadge').textContent, 'Chưa mở khóa');
  assert.equal(h.el('rescueStart').disabled, true);
  h.el('rescueStart').onclick();
  assert.equal(h.phase(), 'ready');
  assert.equal(h.frames.size, 0);
  h.game.leave();
});

test('finishing all HSK 1 lessons unlocks the rescue lobby', async () => {
  const h = harness({ learned: false });
  for (const lesson of Object.values(h.content.lessons).filter(value => value.level === 1))
    h.store.completeLesson(lesson.id, { score: 1, total: 1 });
  h.game.enter(); await h.loaded();
  assert.equal(h.el('rescueStart').disabled, false);
  assert.equal(h.el('rescueLearn').hidden, true);
  assert.ok(h.el('rescueLevel').children.some(option => option.value === 'hsk1'));
  h.el('rescueLevel').value = 'hsk1'; h.el('rescueLevel').onchange();
  assert.match(h.el('rescuePoolBadge').textContent, /^5 từ/);
  h.el('rescueStart').click();
  assert.equal(h.phase(), 'question');
  h.game.leave();
});

test('each rescue round uses only words and distractors from its selected completed topic', async () => {
  const h = harness();
  h.store.completeLesson('next', { score: 2, total: 2 });
  h.store.completeLesson('next-dialogue', { score: 1, total: 1 });
  h.game.enter(); await h.loaded();
  const options = h.el('rescueLevel').children.map(option => option.value);
  assert.ok(options.includes('topic:first-topic'));
  assert.ok(options.includes('topic:next-topic'));
  h.el('rescueLevel').value = 'topic:next-topic'; h.el('rescueLevel').onchange();
  assert.match(h.el('rescuePoolBadge').textContent, /^2 từ/);
  assert.doesNotMatch(h.el('rescueWordPreview').textContent, /你好|你|好/);
  h.el('rescueStart').click();
  const hanzi = new Set(['再见', '谢谢']), meanings = new Set(['tạm biệt', 'cảm ơn']);
  for (let index = 0; index < 8; index++) {
    assert.ok(hanzi.has(h.el('rescueQuestion').textContent));
    assert.equal(h.el('rescueAnswers').children.length, 2);
    assert.ok(h.el('rescueAnswers').children.every(node => meanings.has(node.children.at(-1).textContent)));
    h.setTime(index * 1000 + 100); h.correctButton().click();
    h.frame(index * 1000 + 900);
  }
  assert.equal(h.phase(), 'won');
  assert.ok(h.store.state.attempts.every(attempt => ['unknown', 'next-known'].includes(attempt.itemId)));
  h.game.leave();
});

test('image failure exposes retry and a late earlier load cannot unlock a failed retry', async () => {
  const h = harness(); h.game.enter();
  h.images[0].onerror(new Error('offline')); await flushPromises();
  assert.equal(h.el('rescueStart').disabled, true);
  assert.equal(h.el('rescueRetryArt').hidden, false);
  h.el('rescueRetryArt').click();
  assert.equal(h.images.length, 4);
  h.images[0].onload(); h.images[1].onload(); await flushPromises();
  assert.equal(h.el('rescueStart').disabled, true);
  h.images[2].onload(); h.images[3].onload(); await flushPromises();
  assert.equal(h.el('rescueStart').disabled, false);
  assert.equal(h.el('rescueRetryArt').hidden, true);
  h.game.leave();
});

test('pausing keeps the exact answer nodes and deadline, blocks input, and resumes the same question', async () => {
  const h = harness(); h.game.enter(); await h.loaded(); h.el('rescueStart').click();
  h.frame(1000);
  const choices = [...h.el('rescueAnswers').children], target = h.correctButton();
  const beforeTime = h.el('rescueTime').textContent, question = h.el('rescueQuestion').textContent;
  h.el('rescuePause').click();
  assert.equal(h.phase(), 'paused');
  assert.equal(h.el('rescueAnswers').inert, true);
  assert.equal(h.frames.size, 0);
  target.onclick(); h.event('keydown', { key: '1' });
  assert.equal(h.store.state.attempts.length, 0);
  h.setTime(61000); h.el('rescueResume').click();
  assert.equal(h.phase(), 'question');
  assert.equal(h.el('rescueQuestion').textContent, question);
  assert.deepEqual(h.el('rescueAnswers').children, choices);
  assert.equal(h.el('rescueTime').textContent, beforeTime);
  assert.equal(h.el('rescueAnswers').inert, false);
  target.click();
  assert.equal(h.store.state.attempts.length, 1);
  assert.equal(h.store.state.attempts[0].correct, true);
  assert.equal(h.store.state.attempts[0].responseMs, 1000, 'paused wall time is not answer latency');
  assert.equal(h.phase(), 'jump');
  h.game.leave();
});

test('pause during a jump never enables answers until the next obstacle is visible', async () => {
  const h = harness(); h.game.enter(); await h.loaded(); h.el('rescueStart').click();
  h.setTime(100); h.correctButton().click();
  h.frame(300); h.el('rescuePause').click();
  const current = h.el('rescueAnswers').children;
  assert.ok(current.every(node => node.disabled));
  h.setTime(10000); h.el('rescueResume').click();
  assert.equal(h.phase(), 'jump');
  assert.equal(h.el('rescueAnswers').inert, true);
  assert.ok(current.every(node => node.disabled));
  h.event('keydown', { key: '1' });
  assert.equal(h.store.state.attempts.length, 1);
  h.frame(10600);
  assert.equal(h.phase(), 'question');
  assert.notEqual(h.el('rescueAnswers').children, current);
  assert.ok(h.el('rescueAnswers').children.every(node => !node.disabled));
  assert.equal(h.el('rescueAnswers').inert, false);
  h.game.leave();
});

test('hiding a tab pauses the round and returning does not silently restart its timer', async () => {
  const h = harness(); h.game.enter(); await h.loaded(); h.el('rescueStart').click();
  h.frame(500); h.doc.hidden = true; h.event('visibilitychange');
  const remaining = h.el('rescueTime').textContent;
  assert.equal(h.phase(), 'paused');
  assert.equal(h.frames.size, 0);
  h.setTime(90000); h.doc.hidden = false; h.event('visibilitychange');
  assert.equal(h.phase(), 'paused');
  assert.equal(h.store.state.attempts.length, 0);
  h.el('rescueResume').click();
  assert.equal(h.el('rescueTime').textContent, remaining);
  h.game.leave();
});

test('a lesson modal suspends rescue time and shortcuts until an explicit resume after release', async () => {
  const h = harness(); h.game.enter(); await h.loaded(); h.el('rescueStart').click();
  h.frame(1200);
  const question = h.el('rescueQuestion').textContent;
  const oldAnswer = h.correctButton().onclick, oldPause = h.el('rescuePause').onclick;
  h.game.suspend();
  const remaining = h.el('rescueTime').textContent;
  assert.equal(h.phase(), 'paused');
  assert.equal(h.frames.size, 0);
  let shortcutsIntercepted = 0;
  h.frame(61200);
  for (const key of ['1', 'Escape', 'p', 'P'])
    h.event('keydown', { key, preventDefault() { shortcutsIntercepted++; } });
  oldPause(); oldAnswer(); h.el('rescueStart').onclick();
  assert.equal(shortcutsIntercepted, 0, 'the modal retains control of its own keyboard shortcuts');
  assert.equal(h.phase(), 'paused');
  assert.equal(h.el('rescueTime').textContent, remaining);
  assert.equal(h.el('rescueQuestion').textContent, question);
  assert.equal(h.store.state.attempts.length, 0);
  assert.equal(h.frames.size, 0);
  h.game.release();
  assert.equal(h.phase(), 'paused');
  assert.equal(h.frames.size, 0);
  h.event('keydown', { key: '1' });
  assert.equal(h.store.state.attempts.length, 0);
  h.el('rescueResume').click();
  assert.equal(h.phase(), 'question');
  assert.equal(h.el('rescueTime').textContent, remaining);
  h.setTime(61500); h.correctButton().click();
  assert.equal(h.store.state.attempts.length, 1);
  assert.equal(h.store.state.attempts[0].mode, 'rescue');
  assert.equal(h.store.state.attempts[0].correct, true);
  assert.equal(h.store.state.attempts[0].responseMs, 1500);
  assert.equal(h.phase(), 'jump');
  h.game.leave();
});

test('leaving or changing identity cancels queued frames and makes old answer closures inert', async () => {
  const h = harness(); h.game.enter(); await h.loaded(); h.el('rescueStart').click();
  const oldAnswer = h.correctButton().onclick, oldFrame = [...h.frames.values()][0];
  h.game.leave();
  oldAnswer(); oldFrame(99999);
  assert.equal(h.store.state.attempts.length, 0);
  assert.equal(h.frames.size, 0);
  h.game.enter(); h.el('rescueStart').click();
  const otherAnswer = h.correctButton().onclick, otherFrame = [...h.frames.values()][0];
  const state = emptyState(); state.owner = 'another-account'; state.profile = { createdAt: 2000000 };
  h.store.replaceState(state);
  assert.equal(h.phase(), 'ready');
  otherAnswer(); otherFrame(99999);
  assert.equal(h.store.state.attempts.length, 0);
  assert.equal(h.frames.size, 0);
  assert.equal(h.el('rescueStart').disabled, true);
  h.game.leave();
});

test('synchronous identity replacement during an answer cannot render or schedule the old round', async () => {
  const h = harness(); h.game.enter(); await h.loaded(); h.el('rescueStart').click();
  let replaced = false;
  h.store.subscribe(() => {
    if (replaced || !h.store.state.attempts.length) return;
    replaced = true;
    const state = emptyState(); state.owner = 'new-owner'; state.profile = { createdAt: 3000000 };
    h.store.replaceState(state);
  });
  assert.doesNotThrow(() => h.correctButton().click());
  assert.equal(replaced, true);
  assert.equal(h.phase(), 'ready');
  assert.equal(h.el('rescuePlay').hidden, true);
  assert.equal(h.frames.size, 0);
  assert.equal(h.store.state.attempts.length, 0);
  assert.deepEqual(h.store.state.cards, {});
  h.game.leave();
});

test('restored progress for the same account stops an obsolete round instead of continuing arcade scoring', async () => {
  const h = harness(); h.game.enter(); await h.loaded(); h.el('rescueStart').click();
  h.setTime(100); h.correctButton().click(); h.frame(900);
  assert.equal(h.el('rescueScore').textContent, '100');
  const pendingAnswer = h.correctButton().onclick, pendingFrame = [...h.frames.values()][0];
  const restored = emptyState();
  restored.owner = h.store.state.owner;
  restored.profile = { ...h.store.state.profile };
  h.store.replaceState(restored);
  assert.equal(h.phase(), 'question', 'the owner and profile identity are unchanged');
  h.setTime(1000);
  assert.doesNotThrow(pendingAnswer);
  assert.equal(h.phase(), 'ready');
  assert.equal(h.el('rescueLobby').hidden, false);
  assert.equal(h.el('rescuePlay').hidden, true);
  assert.equal(h.el('rescueSummary').hidden, true);
  assert.equal(h.el('rescueStart').disabled, true);
  assert.equal(h.el('rescueScore').textContent, '0');
  assert.match(h.el('rescueStatus').textContent, /Vốn từ của bạn vừa thay đổi/);
  assert.equal(h.store.state.attempts.length, 0);
  assert.deepEqual(h.store.state.cards, {});
  assert.equal(h.frames.size, 0);
  pendingAnswer(); pendingFrame(99999);
  assert.equal(h.phase(), 'ready');
  assert.equal(h.store.state.attempts.length, 0);
  h.game.leave();
});

test('an answer closure from a prior obstacle cannot answer the next question', async () => {
  const h = harness(); h.game.enter(); await h.loaded(); h.el('rescueStart').click();
  const oldAnswer = h.correctButton().onclick;
  h.setTime(100); oldAnswer(); h.frame(900);
  assert.equal(h.phase(), 'question');
  assert.equal(h.store.state.attempts.length, 1);
  oldAnswer();
  assert.equal(h.store.state.attempts.length, 1);
  assert.equal(h.phase(), 'question');
  h.game.leave();
});

test('keyboard play completes a rescue with separate arcade score and non-repeating learning XP', async () => {
  const h = harness(); h.game.enter(); await h.loaded(); h.el('rescueStart').click();
  for (let index = 0; index < 8; index++) {
    const selected = h.el('rescueAnswers').children.indexOf(h.correctButton());
    h.setTime(index * 1000 + 100);
    h.event('keydown', { key: String(selected + 1) });
    h.event('keydown', { key: String(selected + 1), repeat: true });
    assert.equal(h.store.state.attempts.length, index + 1);
    h.frame(index * 1000 + 900);
  }
  assert.equal(h.phase(), 'won');
  assert.equal(h.el('rescueSummary').hidden, false);
  assert.equal(h.el('rescuePlay').hidden, true);
  assert.equal(h.el('rescuePause').hidden, true);
  assert.match(h.el('rescueSummary').textContent, /Đã cứu được Bắp/);
  assert.match(h.el('rescueSummary').textContent, /8\/8/);
  assert.equal(h.el('rescueScore').textContent, '1350');
  assert.equal(h.store.stats().totalXp, 30, 'only the three distinct known words create learning XP');
  assert.equal(h.frames.size, 0);
  h.event('keydown', { key: '1' });
  assert.equal(h.store.state.attempts.length, 8);
  h.game.leave();
});

test('three timeouts end a run without pretending the player forgot studied vocabulary', async () => {
  const h = harness(); h.game.enter(); await h.loaded(); h.el('rescueStart').click();
  for (let index = 0; index < 3; index++) {
    h.frame(index * 10000 + 9000);
    assert.equal(h.phase(), 'fall');
    h.frame(index * 10000 + 9700);
    if (index < 2) {
      assert.equal(h.phase(), 'feedback');
      assert.match(h.el('rescueFeedbackNote').textContent, /không bị đánh giá là quên từ/);
      h.setTime(index * 10000 + 10000); h.el('rescueNext').click();
    }
  }
  assert.equal(h.phase(), 'lost');
  assert.equal(h.el('rescueSummary').hidden, false);
  assert.equal(h.store.state.attempts.length, 3);
  assert.ok(h.store.state.attempts.every(attempt => !attempt.verified && attempt.xp === 0));
  assert.equal(h.store.stats().skills.read.n, 0);
  assert.deepEqual(h.store.state.cards, {});
  assert.equal(h.frames.size, 0);
  h.game.leave();
});
