const test = require('node:test');
const assert = require('node:assert/strict');
const Game = require('../dist/js/rescue-game.js');
const { createStore, emptyState } = require('../dist/js/store.js');
const flushPromises = () => new Promise(resolve => setImmediate(resolve));

// Real mounted UI, platformer physics, learning engine and Store. This DOM
// double supplies events and layout-independent elements; browser QA owns CSS.
function harness({ learned = true } = {}) {
  let time = 0, nextFrame = 0;
  const frames = new Map(), images = [], events = new Map(), windowEvents = new Map();
  const listen = (map, type, listener) => { const list = map.get(type) || []; list.push(listener); map.set(type, list); };
  const eventObject = (target, patch) => ({ target, currentTarget: target, defaultPrevented: false,
    preventDefault() { this.defaultPrevented = true; }, ...patch });
  const doc = { nodes: new Map(), hidden: false,
    getElementById(id) { return this.nodes.get(id); },
    createElement(tag) { return new Element(tag); },
    addEventListener(type, listener) { listen(events, type, listener); },
  };
  class Element {
    constructor(tag = 'div') {
      this.tagName = tag.toUpperCase(); this.children = []; this.parentNode = null; this.dataset = {};
      this.attrs = {}; this.disabled = false; this.hidden = false; this.inert = false; this.clientWidth = 800;
      this.className = ''; this._text = ''; this.value = ''; this.listeners = new Map(); this.captures = new Set();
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
    getBoundingClientRect() { return { x: 0, y: 0, width: this.clientWidth, height: 360 }; }
    contains(node) { return this === node || this.children.some(child => child.contains(node)); }
    click(patch = {}) { if (!this.disabled) return this.onclick?.(eventObject(this, { detail: 0, ...patch })); }
    addEventListener(type, listener) { listen(this.listeners, type, listener); }
    dispatch(type, patch = {}) {
      const value = eventObject(this, { pointerId: 1, button: 0, ...patch });
      for (const listener of this.listeners.get(type) || []) listener(value);
      this['on' + type]?.(value);
      if (type === 'pointerup' || type === 'pointercancel') this.captures.delete(value.pointerId);
      return value;
    }
    setPointerCapture(id) { this.captures.add(id); }
    hasPointerCapture(id) { return this.captures.has(id); }
    releasePointerCapture(id) { if (this.captures.delete(id)) this.dispatch('lostpointercapture', { pointerId: id }); }
    closest(selector) {
      const matches = selector.split(',').map(value => value.trim()).some(value =>
        value === '[contenteditable="true"]' ? this.attrs.contenteditable === 'true' : this.tagName === value.toUpperCase());
      return matches ? this : this.parentNode?.closest(selector) || null;
    }
    querySelectorAll(selector) {
      const matches = node => selector === 'button' ? node.tagName === 'BUTTON'
        : selector === '[data-rescue-avatar]' ? 'rescueAvatar' in node.dataset : false;
      return this.children.flatMap(node => [...(matches(node) ? [node] : []), ...node.querySelectorAll(selector)]);
    }
  }
  doc.defaultView = {
    performance: { now: () => time },
    requestAnimationFrame(callback) { const id = ++nextFrame; frames.set(id, callback); return id; },
    cancelAnimationFrame(id) { frames.delete(id); },
    addEventListener(type, listener) { listen(windowEvents, type, listener); },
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
    'rescueTime', 'rescueTimeFill', 'rescueTimer', 'rescueWorld', 'rescueTerrain', 'rescueMapObjects',
    'rescueHero', 'rescueFriend', 'rescueControls', 'rescueWalk', 'rescueWalkNote', 'rescueControlHint',
    'rescueMapFill', 'rescueMapProgress']) add(id, 'div', host);
  for (const id of ['rescueStart', 'rescueLearn', 'rescueRetryArt', 'rescuePause', 'rescueResume', 'rescueExit',
    'rescueNext', 'rescueLeft', 'rescueRight', 'rescueJump']) add(id, 'button', host);
  add('rescueLevel', 'select', host); add('rescuePace', 'select', host).value = 'normal';
  for (const name of ['blu', 'bap']) { const node = new Element('button'); node.dataset.rescueAvatar = name; host.appendChild(node); }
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
  const el = id => doc.getElementById(id), phase = () => host.dataset.phase;
  const correctButton = () => el('rescueAnswers').children.find(node => node.children.at(-1)?.textContent
    === Object.values(content.items).find(item => item.hanzi === el('rescueQuestion').textContent)?.vi);
  function dispatch(map, type, patch = {}) {
    const value = eventObject(doc.activeElement || host, patch);
    for (const listener of map.get(type) || []) listener(value);
    return value;
  }
  const event = (type, patch) => dispatch(events, type, patch);
  const windowEvent = (type, patch) => dispatch(windowEvents, type, patch);
  function frame(at) {
    time = Math.max(time, at);
    const scheduled = [...frames.values()]; frames.clear();
    scheduled.forEach(callback => callback(time));
  }
  function advance(ms) { const end = time + ms; while (time < end) frame(Math.min(end, time + 16)); }
  function until(predicate, maxMs = 12000) {
    const end = time + maxMs;
    while (!predicate() && time < end) frame(time + 16);
    assert.ok(predicate(), `expected condition by ${end}ms; phase=${phase()}`);
  }
  function walkToQuestion() {
    assert.equal(phase(), 'walk');
    event('keydown', { key: 'ArrowRight' }); until(() => phase() !== 'walk'); event('keyup', { key: 'ArrowRight' });
    assert.equal(phase(), 'question');
  }
  function land() { until(() => phase() !== 'jump', 2000); assert.equal(phase(), 'walk'); }
  function finishWalk() {
    assert.equal(phase(), 'walk'); event('keydown', { key: 'ArrowRight' });
    until(() => phase() === 'won'); event('keyup', { key: 'ArrowRight' });
  }
  async function loaded() { images.forEach(image => image.onload?.()); await flushPromises(); }
  async function started() { game.enter(); await loaded(); el('rescueStart').click(); assert.equal(phase(), 'walk'); }
  return { game, store, doc, host, el, images, frames, content, event, windowEvent, frame, advance, until,
    loaded, started, correctButton, walkToQuestion, land, finishWalk, phase,
    x: () => parseFloat(el('rescueHero').style.left), y: () => parseFloat(el('rescueHero').style.top),
    get time() { return time; }, get learningOpened() { return learningOpened; } };
}

test('a completed topic and both full-body images must be ready before the idle map starts', async () => {
  const h = harness(); h.game.enter(); h.el('rescueStart').onclick();
  assert.equal(h.phase(), 'ready'); assert.equal(h.frames.size, 0);
  h.images[0].onload(); await flushPromises(); assert.equal(h.el('rescueStart').disabled, true);
  h.images[1].onload(); await flushPromises(); assert.equal(h.el('rescueStart').disabled, false);
  h.el('rescueStart').click();
  assert.equal(h.phase(), 'walk'); assert.equal(h.frames.size, 0);
  assert.equal(h.el('rescuePlay').hidden, true); assert.equal(h.el('rescueWalk').hidden, false);
  assert.equal(h.doc.activeElement, h.el('rescueStage'));
  const x = h.x(); h.advance(20000);
  assert.equal(h.x(), x); assert.equal(h.store.state.attempts.length, 0);
  h.game.leave();
  const empty = harness({ learned: false }); empty.game.enter(); await empty.loaded();
  assert.equal(empty.el('rescueStart').disabled, true); assert.equal(empty.el('rescueLearn').hidden, false);
  empty.el('rescueLearn').click(); assert.equal(empty.learningOpened, 1); empty.game.leave();
});

test('partial topic progress and many studied words stay locked until every topic lesson is complete', async () => {
  const h = harness({ learned: false }); h.store.completeLesson('first', { score: 3, total: 3 });
  for (const itemId of Object.keys(h.content.items)) h.store.recordAttempt({ itemId, skill: 'meaning', correct: true });
  h.game.enter(); await h.loaded();
  assert.equal(h.el('rescuePoolBadge').textContent, 'Chưa mở khóa'); assert.equal(h.el('rescueStart').disabled, true);
  assert.match(h.el('rescuePoolNote').textContent, /chuyên đề/);
  h.el('rescueStart').onclick(); assert.equal(h.phase(), 'ready');
  h.store.completeLesson('first-dialogue', { score: 1, total: 1 });
  assert.equal(h.el('rescueStart').disabled, false); assert.equal(h.el('rescueLevel').value, 'topic:first-topic');
  assert.ok(!h.el('rescueLevel').children.some(option => option.value === 'hsk1'));
  h.el('rescueStart').click(); assert.equal(h.phase(), 'walk'); h.game.leave();
});

test('placement, selected HSK level and old game stamps do not substitute for a completed topic', async () => {
  const h = harness({ learned: false }); h.store.setProfile({ hskLevel: 9, placed: { 1: true } }); h.store.stampGame(1, 'pairs');
  for (const itemId of ['你', '好', '你好']) h.store.recordAttempt({ itemId, skill: 'meaning', correct: true });
  h.game.enter(); await h.loaded(); h.el('rescueStart').onclick();
  assert.equal(h.el('rescueStart').disabled, true); assert.equal(h.phase(), 'ready'); assert.equal(h.frames.size, 0); h.game.leave();
});

test('all required HSK 1 lessons unlock the optional combined review scope', async () => {
  const h = harness({ learned: false });
  for (const lesson of Object.values(h.content.lessons)) h.store.completeLesson(lesson.id, { score: 1, total: 1 });
  h.game.enter(); await h.loaded();
  assert.ok(h.el('rescueLevel').children.some(option => option.value === 'hsk1'));
  h.el('rescueLevel').value = 'hsk1'; h.el('rescueLevel').onchange();
  assert.match(h.el('rescuePoolBadge').textContent, /^5 từ/);
  h.el('rescueStart').click(); assert.equal(h.phase(), 'walk'); h.game.leave();
});

test('eight obstacles use only the selected completed topic and victory still requires walking to the castle', async () => {
  const h = harness(); h.store.completeLesson('next', { score: 2, total: 2 }); h.store.completeLesson('next-dialogue', { score: 1, total: 1 });
  h.game.enter(); await h.loaded(); h.el('rescueLevel').value = 'topic:next-topic'; h.el('rescueLevel').onchange();
  assert.match(h.el('rescuePoolBadge').textContent, /^2 từ/); h.el('rescueStart').click();
  const hanzi = new Set(['再见', '谢谢']), meanings = new Set(['tạm biệt', 'cảm ơn']);
  for (let index = 0; index < 8; index++) {
    h.walkToQuestion(); assert.ok(hanzi.has(h.el('rescueQuestion').textContent));
    assert.equal(h.el('rescueAnswers').children.length, 2);
    assert.ok(h.el('rescueAnswers').children.every(node => meanings.has(node.children.at(-1).textContent)));
    h.advance(100); h.correctButton().click(); h.land();
  }
  assert.equal(h.phase(), 'walk'); assert.equal(h.el('rescueRoute').textContent, '8 / 8');
  assert.equal(h.el('rescueSummary').hidden, true); assert.match(h.el('rescueWalkNote').textContent, /lâu đài/);
  h.advance(10000); assert.equal(h.phase(), 'walk');
  h.finishWalk(); assert.equal(h.el('rescueSummary').hidden, false);
  assert.ok(h.store.state.attempts.every(attempt => ['unknown', 'next-known'].includes(attempt.itemId)));
  assert.equal(h.store.stats().totalXp, 20); h.game.leave();
});

test('image retry ignores a late load from the failed earlier request', async () => {
  const h = harness(); h.game.enter(); h.images[0].onerror(new Error('offline')); await flushPromises();
  assert.equal(h.el('rescueRetryArt').hidden, false); h.el('rescueRetryArt').click();
  assert.equal(h.images.length, 4); h.images[0].onload(); h.images[1].onload(); await flushPromises();
  assert.equal(h.el('rescueStart').disabled, true);
  h.images[2].onload(); h.images[3].onload(); await flushPromises();
  assert.equal(h.el('rescueStart').disabled, false); h.game.leave();
});

test('arrows move a real hero through a scrolling terrain and keyup stops movement without automatic questions', async () => {
  const h = harness(); await h.started();
  assert.ok(h.el('rescueTerrain').children.length > 1);
  const obstacles = h.el('rescueMapObjects').children.filter(node => node.dataset.kind);
  assert.equal(obstacles.length, 8); assert.deepEqual(new Set(obstacles.map(node => node.dataset.kind)), new Set(['gap', 'monster', 'block']));
  const start = h.x();
  h.event('keydown', { key: 'ArrowRight' }); h.advance(500); h.event('keyup', { key: 'ArrowRight' });
  assert.ok(h.x() > start + 90); assert.equal(h.phase(), 'walk'); assert.equal(h.frames.size, 0);
  const stopped = h.x(); h.advance(5000); assert.equal(h.x(), stopped);
  h.event('keydown', { key: 'ArrowLeft' }); h.advance(200); h.event('keyup', { key: 'ArrowLeft' });
  assert.ok(h.x() < stopped); assert.equal(h.el('rescueHero').dataset.facing, 'left');
  h.event('keydown', { key: 'ArrowRight' }); h.advance(650); h.event('keyup', { key: 'ArrowRight' });
  assert.equal(h.phase(), 'walk'); assert.notEqual(h.el('rescueWorld').style.transform, 'translate3d(0px,0,0)');
  assert.equal(h.store.state.attempts.length, 0); assert.equal(h.el('rescuePlay').hidden, true);
  h.walkToQuestion(); assert.equal(h.el('rescuePlay').hidden, false); h.game.leave();
});

test('Up and Space open questions only near an obstacle, and correct answers move the hero along a jump arc', async () => {
  const h = harness(); await h.started();
  h.event('keydown', { key: 'ArrowUp' }); assert.equal(h.phase(), 'walk');
  h.event('keydown', { key: 'ArrowRight' }); h.advance(1000); h.event('keyup', { key: 'ArrowRight' });
  assert.equal(h.phase(), 'walk'); assert.equal(h.el('rescueJump').disabled, false);
  const launchX = h.x(), ground = h.y();
  h.event('keydown', { key: ' ' }); assert.equal(h.phase(), 'question');
  assert.equal(h.x(), launchX); h.advance(120); h.correctButton().click();
  assert.equal(h.phase(), 'jump'); h.advance(300);
  assert.ok(h.x() > launchX); assert.ok(h.y() < ground - 50);
  h.land(); assert.equal(h.y(), ground); assert.equal(h.el('rescueRoute').textContent, '1 / 8');
  assert.equal(h.store.state.attempts.length, 1); h.game.leave();
});

test('game shortcuts leave editable fields, modifier shortcuts and controls outside the game alone', async () => {
  const h = harness(); await h.started(); const x = h.x();
  const input = h.doc.createElement('input'); h.host.appendChild(input);
  assert.equal(h.event('keydown', { key: 'ArrowRight', target: input }).defaultPrevented, false);
  assert.equal(h.event('keydown', { key: 'ArrowRight', target: h.doc.createElement('button') }).defaultPrevented, false);
  assert.equal(h.event('keydown', { key: 'ArrowRight', ctrlKey: true }).defaultPrevented, false);
  h.advance(1000); assert.equal(h.x(), x); assert.equal(h.frames.size, 0); h.game.leave();
});

test('held touch buttons move until pointerup, cancel or lost capture; keyboard activation is a bounded pulse', async () => {
  const h = harness(); await h.started(); const right = h.el('rescueRight');
  for (const ending of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    const x = h.x(); right.dispatch('pointerdown', { pointerId: 7 }); h.advance(180);
    assert.ok(h.x() > x); right.dispatch(ending, { pointerId: 7 });
    const stopped = h.x(); h.advance(1000); assert.equal(h.x(), stopped); assert.equal(h.frames.size, 0);
  }
  const beforeClick = h.x(); right.click({ detail: 1 }); h.advance(400); assert.equal(h.x(), beforeClick);
  right.click({ detail: 0 }); h.advance(400); assert.ok(h.x() > beforeClick); assert.ok(h.x() < beforeClick + 50);
  const ended = h.x(); h.advance(1000); assert.equal(h.x(), ended); assert.equal(h.frames.size, 0); h.game.leave();
});

test('blur, hidden tabs and lesson modals clear held walking input and require a fresh press after explicit resume', async () => {
  for (const reason of ['blur', 'hidden', 'modal']) {
    const h = harness(); await h.started();
    if (reason === 'blur') h.el('rescueRight').dispatch('pointerdown', { pointerId: 8 });
    else h.event('keydown', { key: 'ArrowRight' });
    h.advance(300);
    if (reason === 'blur') h.windowEvent('blur');
    else if (reason === 'hidden') { h.doc.hidden = true; h.event('visibilitychange'); }
    else h.game.suspend();
    assert.equal(h.phase(), 'paused'); const x = h.x(); assert.equal(h.frames.size, 0);
    assert.equal(h.el('rescueRight').hasPointerCapture(8), false, 'pausing releases held touch capture too');
    h.advance(60000);
    if (reason === 'hidden') { h.doc.hidden = false; h.event('visibilitychange'); }
    if (reason === 'modal') h.game.release();
    assert.equal(h.phase(), 'paused'); h.el('rescueResume').click(); assert.equal(h.phase(), 'walk');
    h.advance(1000); assert.equal(h.x(), x); assert.equal(h.frames.size, 0);
    h.event('keydown', { key: 'ArrowRight', repeat: true }); h.advance(200); assert.equal(h.x(), x);
    h.event('keydown', { key: 'ArrowRight' }); h.advance(100); h.event('keyup', { key: 'ArrowRight' });
    assert.ok(h.x() > x); h.game.leave();
  }
});

test('pausing a question preserves its answer nodes and active response time, including a long pause', async () => {
  const h = harness(); await h.started(); h.walkToQuestion(); h.advance(1000);
  const choices = [...h.el('rescueAnswers').children], target = h.correctButton(), beforeTime = h.el('rescueTime').textContent;
  h.el('rescuePause').click(); assert.equal(h.phase(), 'paused'); assert.equal(h.el('rescueAnswers').inert, true);
  target.onclick(); h.event('keydown', { key: '1' }); assert.equal(h.store.state.attempts.length, 0);
  h.advance(60000); h.el('rescueResume').click(); assert.equal(h.phase(), 'question');
  assert.deepEqual(h.el('rescueAnswers').children, choices); assert.equal(h.el('rescueTime').textContent, beforeTime);
  target.click(); assert.equal(h.store.state.attempts[0].responseMs, 1000); assert.equal(h.phase(), 'jump'); h.game.leave();
});

test('pause during a jump cannot reactivate old answers or move on its own after landing', async () => {
  const h = harness(); await h.started(); h.walkToQuestion(); h.advance(100); h.correctButton().click();
  h.advance(200); h.el('rescuePause').click(); const choices = h.el('rescueAnswers').children;
  assert.ok(choices.every(node => node.disabled)); h.advance(9000); h.el('rescueResume').click();
  assert.equal(h.phase(), 'jump'); h.event('keydown', { key: '1' }); assert.equal(h.store.state.attempts.length, 1);
  h.land(); const x = h.x(); h.advance(9000); assert.equal(h.x(), x); assert.equal(h.frames.size, 0);
  h.walkToQuestion(); assert.notEqual(h.el('rescueAnswers').children, choices);
  assert.ok(h.el('rescueAnswers').children.every(node => !node.disabled)); h.game.leave();
});

test('a hidden question remains paused on return without silently consuming its timer', async () => {
  const h = harness(); await h.started(); h.walkToQuestion(); h.advance(500);
  h.doc.hidden = true; h.event('visibilitychange'); const remaining = h.el('rescueTime').textContent;
  h.advance(90000); h.doc.hidden = false; h.event('visibilitychange');
  assert.equal(h.phase(), 'paused'); assert.equal(h.store.state.attempts.length, 0);
  h.el('rescueResume').click(); assert.equal(h.el('rescueTime').textContent, remaining); h.game.leave();
});

test('a lesson modal owns shortcuts until release and an explicit game resume', async () => {
  const h = harness(); await h.started(); h.walkToQuestion(); h.advance(1200);
  const oldAnswer = h.correctButton().onclick, oldPause = h.el('rescuePause').onclick;
  h.game.suspend(); const remaining = h.el('rescueTime').textContent; h.advance(60000);
  for (const key of ['1', 'ArrowRight', 'ArrowUp', ' ', 'Escape', 'p'])
    assert.equal(h.event('keydown', { key }).defaultPrevented, false);
  oldPause(); oldAnswer(); h.el('rescueStart').onclick(); assert.equal(h.phase(), 'paused');
  assert.equal(h.frames.size, 0); h.game.release(); assert.equal(h.phase(), 'paused');
  h.el('rescueResume').click(); assert.equal(h.el('rescueTime').textContent, remaining);
  h.advance(300); h.correctButton().click(); assert.equal(h.store.state.attempts[0].responseMs, 1500); h.game.leave();
});

test('leaving and changing accounts invalidate pending frames, held inputs and answer closures', async () => {
  const h = harness(); await h.started(); h.walkToQuestion();
  const oldAnswer = h.correctButton().onclick, oldFrame = [...h.frames.values()][0];
  h.game.leave(); oldAnswer(); oldFrame(99999);
  assert.equal(h.store.state.attempts.length, 0); assert.equal(h.frames.size, 0);
  h.game.enter(); h.el('rescueStart').click(); h.walkToQuestion();
  const pending = h.correctButton().onclick, pendingFrame = [...h.frames.values()][0];
  const state = emptyState(); state.owner = 'another-account'; state.profile = { createdAt: 2000000 }; h.store.replaceState(state);
  pending(); pendingFrame(99999); h.event('keydown', { key: 'ArrowRight' });
  assert.equal(h.phase(), 'ready'); assert.equal(h.el('rescueStart').disabled, true);
  assert.equal(h.store.state.attempts.length, 0); assert.equal(h.frames.size, 0); h.game.leave();
});

test('synchronous account replacement while recording cannot render or schedule an obsolete round', async () => {
  const h = harness(); await h.started(); h.walkToQuestion(); let replaced = false;
  h.store.subscribe(() => {
    if (replaced || !h.store.state.attempts.length) return;
    replaced = true; const state = emptyState(); state.owner = 'new-owner'; state.profile = { createdAt: 3000000 }; h.store.replaceState(state);
  });
  assert.doesNotThrow(() => h.correctButton().click()); assert.equal(replaced, true);
  assert.equal(h.phase(), 'ready'); assert.equal(h.el('rescuePlay').hidden, true); assert.equal(h.frames.size, 0);
  assert.equal(h.store.state.attempts.length, 0); assert.deepEqual(h.store.state.cards, {}); h.game.leave();
});

test('same-account restored progress stops an obsolete topic without preserving arcade score', async () => {
  const h = harness(); await h.started(); h.walkToQuestion(); h.correctButton().click(); h.land(); h.walkToQuestion();
  assert.equal(h.el('rescueScore').textContent, '100');
  const pending = h.correctButton().onclick, pendingFrame = [...h.frames.values()][0];
  const restored = emptyState(); restored.owner = h.store.state.owner; restored.profile = { ...h.store.state.profile }; h.store.replaceState(restored);
  assert.doesNotThrow(pending); assert.equal(h.phase(), 'ready'); assert.equal(h.el('rescueScore').textContent, '0');
  assert.equal(h.el('rescueStart').disabled, true); assert.match(h.el('rescueStatus').textContent, /vừa thay đổi/);
  pending(); pendingFrame(99999); assert.equal(h.store.state.attempts.length, 0); assert.equal(h.frames.size, 0); h.game.leave();
});

test('an answer closure from a previous obstacle cannot answer after walking to the next one', async () => {
  const h = harness(); await h.started(); h.walkToQuestion(); const oldAnswer = h.correctButton().onclick;
  oldAnswer(); h.land(); oldAnswer(); assert.equal(h.store.state.attempts.length, 1);
  h.walkToQuestion(); oldAnswer(); assert.equal(h.store.state.attempts.length, 1); assert.equal(h.phase(), 'question'); h.game.leave();
});

test('keyboard navigation and answers complete a rescue with separate arcade score and non-repeating XP', async () => {
  const h = harness(); await h.started();
  for (let index = 0; index < 8; index++) {
    h.walkToQuestion(); const answer = h.el('rescueAnswers').children.indexOf(h.correctButton()); h.advance(100);
    h.event('keydown', { key: String(answer + 1) }); h.event('keydown', { key: String(answer + 1), repeat: true });
    assert.equal(h.store.state.attempts.length, index + 1); h.land();
  }
  assert.equal(h.phase(), 'walk'); assert.equal(h.el('rescueSummary').hidden, true); h.finishWalk();
  assert.equal(h.phase(), 'won'); assert.equal(h.el('rescuePause').hidden, true);
  assert.match(h.el('rescueSummary').textContent, /Đã cứu được Bắp/); assert.match(h.el('rescueSummary').textContent, /8\/8/);
  assert.equal(h.el('rescueScore').textContent, '1350'); assert.equal(h.store.stats().totalXp, 30);
  assert.equal(h.el('rescueMapProgress').getAttribute('aria-valuenow'), '100');
  assert.equal(h.frames.size, 0); h.event('keydown', { key: '1' }); assert.equal(h.store.state.attempts.length, 8); h.game.leave();
});

test('three timeouts retry the same uncleared obstacle and lose no learning XP or SRS mastery', async () => {
  const h = harness(); await h.started(); let previousCheckpoint;
  for (let index = 0; index < 3; index++) {
    h.walkToQuestion(); h.advance(9000); assert.equal(h.phase(), 'fall');
    h.until(() => h.phase() !== 'fall', 1000);
    assert.equal(h.el('rescueRoute').textContent, '0 / 8');
    if (index < 2) {
      assert.equal(h.phase(), 'feedback'); assert.match(h.el('rescueFeedbackNote').textContent, /chỉ mất tim/);
      h.el('rescueNext').click(); assert.equal(h.phase(), 'walk');
      if (previousCheckpoint != null) assert.equal(h.x(), previousCheckpoint);
      previousCheckpoint = h.x(); assert.equal(h.frames.size, 0);
    }
  }
  assert.equal(h.phase(), 'lost'); assert.equal(h.store.state.attempts.length, 3);
  assert.ok(h.store.state.attempts.every(attempt => !attempt.verified && attempt.xp === 0));
  assert.equal(h.store.stats().skills.read.n, 0); assert.deepEqual(h.store.state.cards, {}); assert.equal(h.frames.size, 0); h.game.leave();
});

test('two real mistakes respawn at the checkpoint and still leave enough questions for eight successful jumps', async () => {
  const h = harness(); await h.started();
  for (let index = 0; index < 2; index++) {
    h.walkToQuestion(); const wrong = h.el('rescueAnswers').children.find(node => node !== h.correctButton());
    wrong.click(); h.until(() => h.phase() === 'feedback', 1000); h.el('rescueNext').click();
    assert.equal(h.el('rescueRoute').textContent, '0 / 8');
  }
  for (let index = 0; index < 8; index++) { h.walkToQuestion(); h.correctButton().click(); h.land(); }
  assert.equal(h.el('rescueHearts').getAttribute('aria-label'), '1 tim còn lại');
  assert.equal(h.phase(), 'walk'); h.finishWalk(); assert.equal(h.phase(), 'won');
  assert.equal(h.store.state.attempts.length, 10); assert.match(h.el('rescueSummary').textContent, /8\/10/);
  assert.ok(h.store.stats().totalXp <= 30); assert.ok(h.store.allCards().some(card => card.lastGrade === 1)); h.game.leave();
});
