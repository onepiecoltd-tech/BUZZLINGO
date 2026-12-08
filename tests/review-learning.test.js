const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Learning = require('../dist/js/review-learning.js');
const SRS = require('../dist/js/srs.js');
const { createStore } = require('../dist/js/store.js');

function fixture() {
  let time = new Date(2026, 11, 8, 10, 0, 0).getTime();
  const now = () => time;
  const store = createStore({ storage: null, now });
  return { store, now, advance: amount => { time += amount; }, setTime: value => { time = value; } };
}
function answerAll(encounter) {
  for (const item of encounter.items) {
    if (item.mission === 'listen') encounter.markHeard(item.id);
    assert.equal(encounter.answer(item.id, item.correct).correct, true);
  }
}

test('all nine destinations have separate, stable reading, meaning and listening items', () => {
  assert.equal(Learning.items.size, 72);
  for (let level = 1; level <= 9; level++) {
    for (const [mission, count, skill] of [['talk', 2, 'read'], ['pairs', 3, 'meaning'], ['listen', 3, 'audio']]) {
      const items = Learning.forMission(level, mission);
      assert.equal(items.length, count);
      for (const item of items) {
        assert.match(item.id, new RegExp(`^game-${mission}-h${level}-[1-3]$`));
        assert.equal(item.skill, skill);
        assert.equal(Learning.get(item.id), item);
        assert.equal(new Set(item.options).size, item.options.length);
        assert.ok(item.options.includes(item.correct));
        assert.ok(item.hanzi && item.vi && item.explain);
        if (mission === 'listen') {
          assert.equal(item.audio.text, item.model);
          assert.ok(fs.statSync(path.join(__dirname, '../dist', item.audio.src)).size > 0);
        }
      }
    }
  }
  assert.equal(Learning.get('recall-杯'), undefined);
  assert.equal(Learning.has('game-listen-h10-1'), false);
});

test('SRS questions use the ordinary choice renderer and listening cannot disclose text before checking', () => {
  for (const item of Learning.items.values()) {
    const step = Learning.question(item.id);
    assert.equal(step.itemId, item.id);
    assert.equal(step.skill, item.skill);
    assert.equal(step.type, 'choice');
    assert.equal(step.options[step.answer][0], item.correct);
    assert.equal(step.allowSkip, true);
    if (item.mission === 'listen') {
      assert.equal(step.requireAudio, true);
      assert.deepEqual(step.audio, item.audio);
      assert.equal(step.stimulus, undefined);
      assert.equal(step.hint, undefined);
      assert.equal(step.transcript, item.model, 'transcript is the existing after-check-only field');
      assert.ok(!step.prompt.includes(item.model));
      assert.ok(step.options.every(option => option.length === 1));
    } else {
      assert.equal(step.stimulus.hanzi, item.hanzi);
      assert.equal(step.stimulus.pinyin, '');
      assert.ok(step.hint);
    }
  }
  assert.equal(Learning.question('unknown'), null);
});

test('question choices are reshuffled without mutating the catalog or a previous question', () => {
  const id = 'game-listen-h1-1';
  const first = Learning.question(id, { random: () => 0 });
  const second = Learning.question(id, { random: () => 0.999 });
  assert.notDeepEqual(first.options, second.options);
  const original = Learning.get(id).options[0];
  first.options[0][0] = 'Changed in one render';
  assert.equal(Learning.get(id).options[0], original);
  assert.equal(second.options[second.answer][0], Learning.get(id).correct);
});

test('all 27 missions record genuine first responses and independent skill schedules', () => {
  const { store, now } = fixture();
  for (let level = 1; level <= 9; level++) {
    for (const mission of ['talk', 'pairs', 'listen']) {
      const encounter = Learning.createEncounter(store, level, mission, { now });
      answerAll(encounter);
      const result = encounter.summary();
      assert.equal(result.firstCorrect, result.total);
      assert.equal(result.xp, result.total * 10);
      assert.equal(result.complete, true);
      assert.equal(result.canStamp, true);
      assert.deepEqual(result.needsReviewIds, []);
    }
  }
  assert.equal(store.state.attempts.length, 72);
  assert.equal(store.allCards().length, 72);
  assert.equal(store.stats().totalXp, 720);
  assert.ok(store.state.attempts.every(attempt => attempt.mode === 'game' && attempt.verified && !attempt.retry));
  assert.ok(store.allCards().every(card => ['read', 'meaning', 'audio'].includes(card.skill)));
  assert.deepEqual(store.state.lessons, {});
  assert.deepEqual(store.state.gameStamps, {}, 'the UI grants participation stamps only when the whole mission finishes');
  assert.equal(store.stats().skills.speak?.n || 0, 0);
});

test('correcting a wrong guess preserves the first failure and its next-day SRS schedule', () => {
  const { store, now, advance } = fixture();
  const encounter = Learning.createEncounter(store, 1, 'talk', { now });
  const item = encounter.items[0];
  encounter.begin(item.id); advance(1600);
  const wrong = encounter.answer(item.id, item.options.find(option => option !== item.correct));
  assert.equal(wrong.correct, false);
  assert.equal(wrong.xp, 0);
  const scheduled = { ...store.getCard(item.id, item.skill) };
  assert.ok(scheduled.dueAt >= SRS.startOfNextDay(now()));
  advance(500);
  const correction = encounter.answer(item.id, item.correct);
  assert.equal(correction.correct, true);
  assert.equal(correction.retry, true);
  assert.equal(correction.xp, 0);
  assert.deepEqual(store.getCard(item.id, item.skill), scheduled);
  assert.equal(store.state.attempts[0].responseMs, 1600);
  assert.equal(store.state.attempts[0].stage, null);
  assert.equal(store.state.attempts[1].stage, 'game-assisted');
  assert.equal(store.state.attempts[1].hintLevel, 1);
  assert.equal(encounter.summary().firstCorrect, 0);
  assert.deepEqual(encounter.summary().needsReviewIds, [item.id]);
  assert.deepEqual(encounter.summary().scheduledIds, [item.id]);
  assert.equal(store.stats().skills.read.n, 1, 'the corrected answer cannot inflate independent reading accuracy');
  assert.equal(encounter.answer(item.id, item.correct).accepted, false, 'completed responses are idempotent');
});

test('a translation or pinyin hint is retained and never earns independent-answer XP', () => {
  const { store, now } = fixture();
  const encounter = Learning.createEncounter(store, 2, 'pairs', { now });
  const item = encounter.items[0];
  encounter.markHint(item.id);
  const result = encounter.answer(item.id, item.correct);
  assert.equal(result.grade, 2);
  assert.equal(result.xp, 0);
  assert.equal(store.state.attempts[0].stage, 'game-assisted');
  assert.equal(store.state.attempts[0].retry, false);
  assert.equal(store.stats().skills.read.n, 0);
  assert.equal(encounter.summary().firstCorrect, 0);
  assert.equal(encounter.summary().firstTryCorrect, 1);
  assert.equal(encounter.summary().hints, 1);
  assert.deepEqual(encounter.summary().needsReviewIds, [item.id]);
});

test('re-entering a completed game cannot farm XP or move not-due cards', () => {
  const { store, now, setTime } = fixture();
  const first = Learning.createEncounter(store, 3, 'pairs', { now });
  answerAll(first);
  assert.equal(store.stats().skills.read.n, 3);
  const snapshot = JSON.stringify(store.state.cards);
  const again = Learning.createEncounter(store, 3, 'pairs', { now });
  answerAll(again);
  assert.equal(again.summary().xp, 0);
  assert.equal(store.stats().totalXp, 30);
  assert.equal(JSON.stringify(store.state.cards), snapshot);
  assert.equal(store.stats().skills.read.n, 3, 'early replay cannot inflate independent accuracy');
  assert.ok(store.state.attempts.slice(3).every(attempt => attempt.stage === 'game-practice'));
  const dueAt = Math.max(...first.items.map(item => store.getCard(item.id, item.skill).dueAt));
  setTime(dueAt + 1);
  const due = Learning.createEncounter(store, 3, 'pairs', { now });
  answerAll(due);
  assert.equal(due.summary().xp, 30);
  assert.equal(store.stats().totalXp, 60);
  assert.equal(store.stats().skills.read.n, 6, 'independent due responses count again');
});

test('a wrong early replay stays practice evidence while scheduling the real failure for review', () => {
  const { store, now } = fixture();
  const first = Learning.createEncounter(store, 3, 'pairs', { now });
  answerAll(first);
  const item = first.items[0], previousDue = store.getCard(item.id, item.skill).dueAt;
  const replay = Learning.createEncounter(store, 3, 'pairs', { now });
  const wrong = replay.answer(item.id, item.options.find(option => option !== item.correct));
  assert.equal(wrong.correct, false);
  assert.equal(wrong.xp, 0);
  assert.equal(store.state.attempts.at(-1).stage, 'game-practice');
  assert.equal(store.stats().skills.read.n, 3);
  assert.equal(store.getCard(item.id, item.skill).lastGrade, 1);
  assert.ok(store.getCard(item.id, item.skill).dueAt < previousDue);
  assert.deepEqual(replay.summary().needsReviewIds, [item.id]);
});

test('restarting after a wrong response cannot turn its correction into reward or later review', () => {
  const { store, now } = fixture();
  const failed = Learning.createEncounter(store, 4, 'talk', { now });
  const item = failed.items[0];
  failed.answer(item.id, item.options.find(option => option !== item.correct));
  const scheduled = { ...store.getCard(item.id, item.skill) };
  failed.close();
  const restarted = Learning.createEncounter(store, 4, 'talk', { now });
  assert.equal(restarted.answer(item.id, item.correct).xp, 0);
  assert.deepEqual(store.getCard(item.id, item.skill), scheduled);
});

test('listening waits for completed playback and transcript-only work produces no listening score or stamp', () => {
  const { store, now } = fixture();
  const encounter = Learning.createEncounter(store, 9, 'listen', { now });
  const first = encounter.items[0];
  assert.deepEqual(encounter.answer(first.id, first.correct), { accepted: false, needsAudio: true });
  assert.equal(store.state.attempts.length, 0);
  for (const item of encounter.items) {
    encounter.revealTranscript(item.id);
    const result = encounter.answer(item.id, item.correct);
    assert.equal(result.recorded, false);
    assert.equal(result.grade, null);
    assert.equal(result.xp, 0);
  }
  assert.equal(encounter.summary().complete, true);
  assert.equal(encounter.summary().canStamp, false);
  assert.equal(encounter.summary().firstCorrect, 0);
  assert.equal(encounter.summary().transcriptIds.length, 3);
  assert.equal(store.state.attempts.length, 0);
  assert.equal(store.allCards().length, 0);
});

test('hearing audio after opening its transcript does not silently become an unaided listening result', () => {
  const { store, now } = fixture();
  const encounter = Learning.createEncounter(store, 7, 'listen', { now });
  const item = encounter.items[0];
  encounter.revealTranscript(item.id);
  encounter.markHeard(item.id);
  assert.equal(encounter.answer(item.id, item.correct).recorded, false);
  assert.equal(store.state.attempts.length, 0);
});

test('a genuine listening mistake stays in accuracy while its assisted correction is excluded', () => {
  const { store, now } = fixture();
  const encounter = Learning.createEncounter(store, 8, 'listen', { now });
  for (const item of encounter.items) {
    encounter.markHeard(item.id);
    encounter.answer(item.id, item.options.find(option => option !== item.correct));
    encounter.answer(item.id, item.correct);
  }
  assert.equal(encounter.summary().canStamp, true, 'the stamp represents completed participation, not mastery');
  assert.equal(encounter.summary().firstCorrect, 0);
  assert.equal(encounter.summary().mistakes, 3);
  assert.equal(store.stats().skills.listen.n, 3);
  assert.equal(store.stats().skills.listen.accuracy, 0);
  assert.equal(store.stats().totalXp, 0);
});

test('only valid, current encounters can write answers, including after an account switch', () => {
  const { store, now } = fixture();
  const encounter = Learning.createEncounter(store, 5, 'pairs', { now });
  const item = encounter.items[0];
  assert.equal(encounter.answer('unknown', 'answer').accepted, false);
  assert.equal(encounter.answer(item.id, 'not one of the choices').accepted, false);
  encounter.close();
  assert.equal(encounter.answer(item.id, item.correct).accepted, false);
  assert.equal(encounter.markHint(item.id), false);
  const next = Learning.createEncounter(store, 5, 'pairs', { now });
  store.state.owner = 'a-different-user';
  assert.equal(next.answer(item.id, item.correct).accepted, false);
  assert.equal(next.markHeard(item.id), false);
  assert.equal(store.state.attempts.length, 0);
});

test('mission order prioritizes overdue and previously missed words while keeping conversations coherent', () => {
  const now = 5000;
  const items = Learning.forMission(6, 'pairs');
  const state = { cards: {
    [items[0].id + ':meaning']: { dueAt: 9000 },
    [items[1].id + ':meaning']: { dueAt: 1000 },
    [items[2].id + ':meaning']: { dueAt: 8000 },
  }, attempts: [{ itemId: items[2].id, correct: false }] };
  assert.deepEqual(Learning.forMission(6, 'pairs', state, now).map(item => item.id), [items[1].id, items[2].id, items[0].id]);
  assert.deepEqual(Learning.forMission(6, 'talk', state, now).map(item => item.index), [0, 1]);
});

// Small DOM double for event and cancellation regressions; browser layout is checked separately.
function gameHarness(audio) {
  const doc = { nodes: new Map(), getElementById(id) { return this.nodes.get(id); }, createElement(tag) { return new Element(tag); } };
  class Element {
    constructor(tag = 'div') {
      this.tagName = tag; this.children = []; this.parentNode = null; this.dataset = {}; this.attrs = {};
      this.style = { setProperty() {} }; this.disabled = false; this.hidden = false; this.className = ''; this._text = '';
    }
    get textContent() { return this._text + this.children.map(child => child.textContent).join(''); }
    set textContent(value) { this.replaceChildren(); this._text = String(value); }
    get isConnected() { return !!this.attached || !!this.parentNode?.isConnected; }
    get options() { return this.children; }
    appendChild(node) { node.parentNode = this; this.children.push(node); return node; }
    append(...nodes) { nodes.forEach(node => this.appendChild(node)); }
    replaceChildren(...nodes) { this.children.forEach(node => { node.parentNode = null; }); this.children = []; this._text = ''; this.append(...nodes); }
    remove() { if (this.parentNode) this.parentNode.children = this.parentNode.children.filter(node => node !== this); this.parentNode = null; }
    setAttribute(key, value) { this.attrs[key] = String(value); }
    focus() { doc.activeElement = this; }
    click() { if (!this.disabled) return this.onclick?.(); }
    querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
    querySelectorAll(selector) {
      const matches = node => {
        if (selector === 'button') return node.tagName === 'button';
        if (selector === 'button:not(:disabled)') return node.tagName === 'button' && !node.disabled;
        if (selector.startsWith('.')) return node.className.split(' ').includes(selector.slice(1));
        const attribute = /^\[data-([\w-]+)(?:="([^"]*)")?\]$/.exec(selector);
        return attribute && attribute[1] in node.dataset && (attribute[2] === undefined || node.dataset[attribute[1]] === attribute[2]);
      };
      return this.children.flatMap(node => [...(matches(node) ? [node] : []), ...node.querySelectorAll(selector)]);
    }
  }
  const add = (id, parent, tag = 'div') => { const node = new Element(tag); doc.nodes.set(id, node); if (parent) parent.appendChild(node); return node; };
  const host = add('reviewGame'); host.attached = true;
  for (const id of ['rgTitle', 'rgProgress', 'rgLocation']) add(id, host);
  add('rgLevel', host, 'select');
  const map = add('rgMap', host), meet = add('rgMeet', host, 'button');
  add('rgPlayer', map, 'img');
  for (const stop of ['talk', 'pairs', 'listen']) { const node = new Element('button'); node.dataset.stop = stop; map.appendChild(node); }
  for (const step of ['left', 'up', 'down', 'right']) { const node = new Element('button'); node.dataset.step = step; host.appendChild(node); }
  for (const avatar of ['bap', 'blu']) { const node = new Element('button'); node.dataset.avatar = avatar; host.appendChild(node); }
  const task = add('rgTask', host); add('rgTaskTitle', task); const box = add('rgChallenge', task); add('rgFeedback', task); add('rgBack', task, 'button');
  const { store } = fixture();
  const Game = require('../dist/js/review-game.js');
  const game = Game.mount(doc, store, require('../dist/js/recall-data.js'), [{ level: 1, scene: 'neighborhood' }], new Map(), audio);
  function enterListening() {
    game.enter(1);
    map.onkeydown({ target: map, key: 'ArrowRight', preventDefault() {} });
    meet.click();
  }
  return { doc, store, game, host, map, box, enterListening,
    button: label => box.querySelectorAll('button').find(node => node.textContent === label) };
}

test('the game recovers from rejected audio and never opens answer choices before playback', async () => {
  const h = gameHarness({ play: () => Promise.reject(Error('offline')), stop() {} });
  h.enterListening();
  const choices = h.box.querySelector('.rg-answers');
  assert.equal(choices.hidden, true);
  choices.children[0].click();
  assert.equal(h.store.state.attempts.length, 0, 'even a synthetic click cannot bypass listening');
  const play = h.button('Nghe câu');
  await play.click();
  assert.equal(play.disabled, false);
  assert.equal(play.textContent, 'Thử phát lại');
  assert.equal(choices.hidden, true);
  assert.match(h.box.querySelector('.rg-learning-note').textContent, /Chưa phát được/);
  h.game.leave();
});

test('late audio completion cannot reveal answers in the next game visit', async () => {
  const pending = [];
  const h = gameHarness({ play: () => new Promise(resolve => pending.push(resolve)), stop() {} });
  h.enterListening();
  const request = h.button('Nghe câu').click();
  h.game.leave(); h.enterListening();
  const currentChoices = h.box.querySelector('.rg-answers');
  pending[0](true); await request;
  assert.equal(currentChoices.hidden, true);
  assert.equal(h.store.state.attempts.length, 0);
  assert.equal(h.button('Nghe câu').disabled, false);
  h.game.leave();
});

test('the game transcript fallback completes assisted reading without a listening stamp or score', () => {
  const h = gameHarness({ play: () => Promise.resolve(false), stop() {} });
  h.enterListening();
  const words = Learning.forMission(1, 'listen');
  for (let index = 0; index < words.length; index++) {
    h.button('Xem câu mẫu để đọc').click();
    assert.equal(h.box.querySelector('.rg-transcript').hidden, false);
    const choices = h.box.querySelector('.rg-answers');
    choices.children.find(node => node.textContent === words[index].correct).click();
    if (index < words.length - 1) h.button('Nghe câu tiếp theo').click();
  }
  assert.ok(h.box.querySelector('.rg-summary'));
  assert.match(h.box.textContent, /Đã luyện với câu mẫu/);
  assert.deepEqual(h.store.state.gameStamps, {});
  assert.equal(h.store.state.attempts.length, 0);
  assert.equal(h.store.stats().totalXp, 0);
  h.game.leave();
});
