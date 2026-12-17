const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const F = require('../dist/js/foundations.js');
const Shadow = require('../dist/js/shadowing.js');
const source = name => fs.readFileSync(path.join(__dirname, '../dist/js', name), 'utf8');
const flush = () => new Promise(resolve => setImmediate(resolve));

// Minimal DOM double for event/state checks; this does not test browser layout or media hardware.
function stageDouble() {
  let html = '', nodes = [];
  const root = {
    set innerHTML(value) {
      html = value;
      nodes = [...value.matchAll(/<([\w-]+)\b([^>]*)>/g)].map(([, tag, attrs]) => {
        const values = Object.fromEntries([...attrs.matchAll(/([\w-]+)="([^"]*)"/g)].map(m => [m[1], m[2]]));
        const classes = new Set((values.class || '').split(' '));
        return { tag, ...values, dataset: Object.fromEntries(Object.entries(values).filter(([k]) => k.startsWith('data-')).map(([k, v]) => [k.slice(5), v])),
          hidden: /(?:^|\s)hidden(?:\s|$)/.test(attrs), disabled: /(?:^|\s)disabled(?:\s|$)/.test(attrs), style: {}, textContent: '',
          classList: { add: v => classes.add(v), remove: v => classes.delete(v), toggle: (v, on) => on ? classes.add(v) : classes.delete(v) },
          setAttribute(k, v) { this[k] = v; }, focus() {}, pause() {},
          click() { if (!this.disabled) return this.onclick?.(); },
        };
      });
    },
    get innerHTML() { return html; },
    querySelector(s) { return this.querySelectorAll(s)[0] || null; },
    querySelectorAll(s) { return nodes.filter(n => s.startsWith('#') ? n.id === s.slice(1) : s.startsWith('[') ? s.slice(1, -1) in n : (n.class || '').split(' ').includes(s.slice(1))); },
  };
  return root;
}
function uiDouble() {
  const dispose = [], finishes = [];
  return { stage: stageDouble(), finishes, useFooter() {}, onDispose: f => dispose.push(f), dispose: () => dispose.forEach(f => f()), finish: r => finishes.push(r) };
}
const sample = F.create().steps.find(s => s.type === 'shadow');
function shadowHarness(shadowStep = sample) {
  const ui = uiDouble(), plays = [], recalls = [];
  const B = { U: { esc: x => String(x), $: (s, r) => r.querySelector(s) }, Audio: { play: (...args) => new Promise(resolve => plays.push({ resolve, args })), stop() {} }, Render: { speak: s => recalls.push(s) } };
  Shadow.mount(shadowStep, ui, B);
  return { ui, plays, recalls, el: id => ui.stage.querySelector('#' + id) };
}

test('foundation graph has valid unique references and remains separate from HSK', () => {
  const f = F.create(), ids = f.steps.map(s => s.id);
  assert.equal(new Set(ids).size, ids.length);
  const c = { window: {} }; vm.runInNewContext(source('content.js'), c);
  const C = c.window.Buzz.Content;
  for (const id of f.order) {
    assert.equal(C.lessons[id], undefined);
    assert.ok(!C.lessonOrder.includes(id));
    assert.equal(f.lessons[id].foundation, true);
    for (const sid of f.lessons[id].stepIds) {
      const s = f.steps.find(x => x.id === sid);
      assert.ok(s && f.items[s.itemId]);
      if (s.type === 'choice') {
        assert.ok(s.options[s.answer]);
        assert.equal(new Set(s.options.map(x => x[0])).size, s.options.length);
      }
      if (s.audio) assert.match(s.audio.text, /[\u4e00-\u9fff]/, 'TTS gets Hanzi, never isolated Latin letter names');
    }
  }
});
test('foundation progression resumes first unfinished lesson and ends without looping', () => {
  const progress = {};
  for (const id of F.order) { assert.equal(F.next(progress), id); progress[id] = { status: 'done' }; }
  assert.equal(F.next(progress), null);
  progress[F.order[2]].status = 'in-progress';
  assert.equal(F.next(progress), F.order[2]);
});
test('shadow adapter preserves source and does not share mutable audio', () => {
  const original = { id: 's', type: 'speak', audio: { text: '你好' } };
  const s = Shadow.asStep(original, 'xin chào'); s.audio.text = '谢谢';
  assert.equal(original.audio.text, '你好'); assert.equal(original.type, 'speak');
  assert.equal(s.meaning, 'xin chào'); assert.equal(s.type, 'shadow');
});
test('shadow gates each stage on audio completion, then delegates hidden-model recall without awarding preparation XP', async () => {
  const h = shadowHarness();
  for (let i = 0; i < 3; i++) {
    assert.equal(h.el('shadowNext').disabled, true);
    h.el('shadowNext').onclick(); assert.equal(h.recalls.length, 0);
    const p = h.el('shadowPlay').click();
    assert.equal(h.plays[i].args[2].wait, true);
    assert.equal(h.el('shadowNext').disabled, true);
    h.plays[i].resolve(true); await p;
    assert.equal(h.el('shadowNext').disabled, false);
    h.el('shadowNext').click();
  }
  assert.equal(h.ui.finishes.length, 0);
  assert.equal(h.recalls.length, 1); assert.equal(h.recalls[0].recall, true);
  assert.equal(h.recalls[0].meaning, sample.meaning);
});
test('shadow failed audio does not unlock a stage; skip is unscored', async () => {
  const h = shadowHarness();
  const p = h.el('shadowSlow').click(); h.plays[0].resolve(false); await p;
  assert.equal(h.el('shadowNext').disabled, true);
  assert.match(h.el('shadowStatus').textContent, /Chưa phát/);
  h.el('shadowSkip').click(); assert.deepEqual(h.ui.finishes, [{ skipped: true }]);
});
test('shadow ignores late playback after disposal', async () => {
  const h = shadowHarness(); const p = h.el('shadowPlay').click();
  h.ui.dispose(); h.plays[0].resolve(true); await p;
  assert.equal(h.el('shadowNext').disabled, true);
  assert.equal(h.ui.finishes.length, 0);
});
test('shadow back navigation ignores completion from the abandoned stage', async () => {
  const h = shadowHarness(); let p = h.el('shadowPlay').click(); h.plays[0].resolve(true); await p;
  h.el('shadowNext').click(); p = h.el('shadowPlay').click();
  h.el('shadowBack').click(); h.plays[1].resolve(true); await p;
  h.el('shadowNext').click();
  assert.equal(h.el('shadowNext').disabled, true, 'stage 2 must still be practiced');
});

function audioHarness({ voices = [{ lang: 'zh-CN' }], rejectMedia = false } = {}) {
  const utterances = [], media = [], timers = new Map(), listeners = {}; let serial = 0;
  const synth = { getVoices: () => voices, addEventListener() {}, cancel() {}, speak: u => utterances.push(u) };
  class Utterance { constructor(text) { this.text = text; } }
  class Audio { constructor(src) { this.src = src; this.paused = false; media.push(this); } play() { return rejectMedia ? Promise.reject(Error('missing')) : Promise.resolve(); } pause() { this.paused = true; } }
  const document = { hidden: false, addEventListener: (key, fn) => { listeners[key] = fn; } };
  const c = { window: { speechSynthesis: synth, SpeechSynthesisUtterance: Utterance }, speechSynthesis: synth, SpeechSynthesisUtterance: Utterance, document, Audio,
    setTimeout: (fn, ms) => { timers.set(++serial, { fn, ms }); return serial; }, clearTimeout: id => timers.delete(id) };
  vm.runInNewContext(source('audio.js'), c);
  return { api: c.window.Buzz.Audio, buzz: c.window.Buzz, utterances, media, timers, synth, document, listeners };
}
test('audio wait resolves only on end, not start', async () => {
  const h = audioHarness(); let settled = false;
  const p = h.api.play({ text: '你好' }, .85, { wait: true }).then(ok => { settled = true; return ok; });
  h.utterances[0].onstart(); await flush(); assert.equal(settled, false);
  h.utterances[0].onend(); assert.equal(await p, true); assert.equal(h.timers.size, 0);
});
test('workshop listening requires completed playback; switching speed cannot reveal the transcript', async () => {
  const ui = uiDouble(), plays = [];
  let ready = false;
  ui.setReady = (value) => { ready = !!value; };
  const Audio = {
    whenReady: () => Promise.resolve(), voiceState: () => 'yes',
    play: (spec, rate, opts) => new Promise(resolve => plays.push({ opts, resolve })),
  };
  const c = { window: { Buzz: { Audio } }, document: { addEventListener() {} } };
  vm.runInNewContext(source('renderers.js'), c);
  c.window.Buzz.Render.choice({
    title: 'Nghe', prompt: 'Chọn đáp án', options: [['A'], ['B']], answer: 0,
    audio: { text: '原文' }, transcript: '原文', requireAudio: true,
  }, ui);
  const el = id => ui.stage.querySelector('#' + id);
  ui.stage.querySelector('.answer').click();
  assert.equal(ready, false);
  ui.onCheck();
  assert.equal(ui.finishes.length, 0);
  const first = el('playAudio').click();
  const second = el('playSlow').click();
  assert.ok(plays.every(p => p.opts.wait));
  plays[0].resolve(false); await first;
  assert.equal(ready, false);
  assert.equal(el('workshopTranscript').hidden, true);
  plays[1].resolve(true); await second;
  assert.equal(ready, true);
  ui.onCheck();
  assert.equal(ui.finishes[0].correct, true);
  assert.equal(el('workshopTranscript').hidden, false);
});

function listeningChoiceHarness(step = {}, options = {}) {
  const ui = uiDouble(), plays = [];
  let ready = false, stops = 0;
  ui.setReady = (value) => { ready = !!value; };
  ui.finish = (result) => { ui.done = true; ui.finishes.push(result); };
  const Audio = {
    whenReady: options.whenReady || (() => Promise.resolve()),
    voiceState: options.voiceState || (() => 'yes'),
    play: (spec, rate, opts) => new Promise((resolve, reject) => plays.push({ spec, rate, opts, resolve, reject })),
    stop() { stops++; },
  };
  const c = { window: { Buzz: { Audio } }, document: { addEventListener() {} } };
  vm.runInNewContext(source('renderers.js'), c);
  c.window.Buzz.Render.choice({
    title: 'Nghe', prompt: 'Chọn câu vừa nghe', options: [['你好'], ['再见']], answer: 0,
    skill: 'audio', audio: { text: '你好' }, explain: 'Xin chào.', ...step,
  }, ui);
  return { ui, plays, Audio, el: id => ui.stage.querySelector('#' + id),
    get ready() { return ready; }, get stops() { return stops; } };
}

test('ordinary listening and tone choices require full playback even without a requireAudio flag', async () => {
  for (const skill of ['audio', 'tone']) {
    const h = listeningChoiceHarness({ skill });
    h.ui.stage.querySelector('.answer').click();
    assert.equal(h.ready, false);
    h.ui.onCheck(); assert.equal(h.ui.finishes.length, 0);
    const playback = h.el('playAudio').click();
    assert.equal(h.plays[0].opts.wait, true);
    assert.equal(h.ready, false);
    h.ui.onCheck(); assert.equal(h.ui.finishes.length, 0);
    h.plays[0].resolve(true); await playback;
    assert.equal(h.ready, true);
    h.ui.onCheck(); h.ui.onCheck();
    assert.equal(h.ui.finishes.length, 1);
    assert.equal(h.ui.finishes[0].correct, true);
    assert.equal(h.ui.finishes[0].degraded, false);
  }
});

test('replaying a heard question suspends checking until the latest playback completes', async () => {
  const h = listeningChoiceHarness();
  h.ui.stage.querySelector('.answer').click();
  let playback = h.el('playAudio').click(); h.plays[0].resolve(true); await playback;
  assert.equal(h.ready, true);
  playback = h.el('playSlow').click();
  assert.equal(h.ready, false);
  h.ui.onCheck(); assert.equal(h.ui.finishes.length, 0);
  h.plays[1].resolve(true); await playback;
  h.ui.onCheck(); assert.equal(h.ui.finishes.length, 1);
});

test('audio errors offer an unscored skip; a successful retry clears degraded state', async () => {
  const h = listeningChoiceHarness();
  h.ui.stage.querySelector('.answer').click();
  let playback = h.el('playAudio').click();
  h.plays[0].reject(new Error('media device failed')); await playback;
  assert.equal(h.ready, false);
  assert.equal(h.el('skipAudio').hidden, false);
  assert.match(h.el('audioNote').textContent, /Chưa phát/);
  h.ui.onCheck(); assert.equal(h.ui.finishes.length, 0);
  playback = h.el('playAudio').click(); h.plays[1].resolve(true); await playback;
  assert.equal(h.el('skipAudio').hidden, true);
  assert.equal(h.ready, true);
  h.ui.onCheck();
  assert.equal(h.ui.finishes[0].degraded, false);

  const failed = listeningChoiceHarness();
  failed.Audio.play = () => { throw new Error('unavailable'); };
  await failed.el('playAudio').click();
  failed.el('skipAudio').click(); failed.el('skipAudio').onclick(); failed.ui.onCheck();
  assert.equal(failed.ui.finishes.length, 1);
  assert.equal(failed.ui.finishes[0].skipped, true);
  assert.equal(failed.ui.finishes[0].correct, undefined);
  assert.equal(failed.stops, 1);
});

test('known missing Mandarin voice offers skip without creating a listening attempt', async () => {
  const h = listeningChoiceHarness({}, { voiceState: () => 'no' });
  await flush();
  assert.equal(h.el('skipAudio').hidden, false);
  assert.match(h.el('audioNote').textContent, /chưa có giọng Mandarin/);
  assert.equal(h.ui.finishes.length, 0);
  h.el('skipAudio').click();
  assert.equal(h.ui.finishes.length, 1);
  assert.equal(h.ui.finishes[0].skipped, true);
  assert.equal(h.plays.length, 0);
});

test('late playback and voice readiness cannot unlock or alter a disposed question', async () => {
  let readyVoices;
  const h = listeningChoiceHarness({}, {
    voiceState: () => 'no', whenReady: () => new Promise(resolve => { readyVoices = resolve; }),
  });
  h.ui.stage.querySelector('.answer').click();
  const playback = h.el('playAudio').click();
  await flush();
  const note = h.el('audioNote').textContent;
  h.ui.dispose();
  h.plays[0].resolve(true); readyVoices(); await playback; await flush();
  assert.equal(h.ready, false);
  assert.equal(h.el('audioNote').textContent, note);
  assert.equal(h.el('skipAudio').hidden, true);
  h.ui.onCheck(); assert.equal(h.ui.finishes.length, 0);
});

test('late voice readiness does not invalidate successful recording playback', async () => {
  let readyVoices;
  const h = listeningChoiceHarness({}, {
    voiceState: () => 'no', whenReady: () => new Promise(resolve => { readyVoices = resolve; }),
  });
  h.ui.stage.querySelector('.answer').click();
  const playback = h.el('playAudio').click();
  await flush();
  h.plays[0].resolve(true); await playback;
  readyVoices(); await flush();
  assert.equal(h.ready, true);
  assert.equal(h.el('skipAudio').hidden, true);
  h.ui.onCheck(); assert.equal(h.ui.finishes[0].degraded, false);
});

test('ordinary reading with optional audio still permits a reading answer without listening', () => {
  const h = listeningChoiceHarness({ skill: 'read' });
  h.ui.stage.querySelector('.answer').click();
  assert.equal(h.ready, true);
  h.ui.onCheck();
  assert.equal(h.ui.finishes.length, 1);
  assert.equal(h.plays.length, 0);
});

test('audio error and timeout cannot masquerade as completion', async () => {
  const h = audioHarness(); let p = h.api.play({ text: '你好' }, .85, { wait: true });
  h.utterances[0].onerror(); assert.equal(await p, false);
  p = h.api.play({ text: '你好' }, .85, { wait: true });
  [...h.timers.values()].find(x => x.ms === 30000).fn();
  assert.equal(await p, false); assert.equal(h.timers.size, 0);
});
test('a long slow passage can play beyond 30 seconds and still requires its end event', async () => {
  const h = audioHarness({ voices: [{ lang: 'zh-Hans-CN' }] });
  assert.equal(h.api.voiceState(), 'yes');
  const p = h.api.play({ text: '邻里关系'.repeat(40) }, .55, { wait: true });
  assert.deepEqual([...h.timers.values()].map(t => t.ms), [30000]);
  h.utterances[0].onstart();
  assert.equal(h.timers.size, 1);
  assert.ok([...h.timers.values()][0].ms > 60000);
  h.utterances[0].onend();
  assert.equal(await p, true);
  assert.equal(h.timers.size, 0);
});
test('a restored workshop draft counts only Han characters and remains editable', () => {
  const c = { window: { Buzz: {} }, document: { addEventListener() {} } };
  vm.runInNewContext(source('renderers.js'), c);
  const ui = uiDouble();
  let saved = '申请 HSK 9。';
  ui.draft = { read: () => saved, write: value => { saved = value; } };
  c.window.Buzz.Render.extendedResponse({ criteria: [], model: '申请。' }, ui);
  const el = id => ui.stage.querySelector('#' + id);
  assert.equal(el('workshopDraft').value, saved);
  assert.equal(el('workshopLength').textContent, '2 chữ Hán');
  assert.equal(el('workshopCompare').disabled, false);
  el('workshopDraft').value = 'HSK 9';
  el('workshopDraft').oninput();
  assert.equal(el('workshopCompare').disabled, true);
  assert.equal(el('workshopLength').textContent, '0 chữ Hán');
  assert.equal(saved, 'HSK 9');
});
test('Chinese-to-Vietnamese translation accepts a saved Vietnamese draft and rejects blank or Han-only input', () => {
  const c = { window: { Buzz: {} }, document: { addEventListener() {} } };
  vm.runInNewContext(source('renderers.js'), c);
  const ui = uiDouble();
  ui.draft = { read: () => 'Ủy ban sẽ xem lại.', write() {} };
  c.window.Buzz.Render.extendedResponse({
    criteria: ['Giữ đúng chủ thể.'], model: 'Ủy ban sẽ xem xét lại.', responseLang: 'vi',
    translationSource: { text: '委员会将重新审查。', lang: 'zh-Hans' },
  }, ui);
  const draft = ui.stage.querySelector('#workshopDraft');
  const compare = ui.stage.querySelector('#workshopCompare');
  assert.equal(draft.lang, 'vi');
  assert.equal(draft.value, 'Ủy ban sẽ xem lại.');
  assert.equal(compare.disabled, false);
  assert.equal(ui.stage.querySelector('#workshopModel').hidden, true);
  for (const value of ['   ', '委员会', '12']) {
    draft.value = value;
    draft.oninput();
    assert.equal(compare.disabled, true);
  }
  draft.value = 'Hội đồng sẽ xem lại.';
  draft.oninput();
  assert.equal(compare.disabled, false);
});
test('audio replacement cancels previous wait; stale callbacks do not end new playback', async () => {
  const h = audioHarness(); const first = h.api.play({ text: '你好' }, .85, { wait: true });
  const second = h.api.play({ text: '谢谢' }, .85, { wait: true });
  assert.equal(await first, false); h.utterances[0].onend();
  h.utterances[1].onend(); assert.equal(await second, true);
});
test('audio file stop pauses media and resolves cancelled wait', async () => {
  const h = audioHarness(); const p = h.api.play({ src: 'clip.mp3', text: '你好' }, .85, { wait: true });
  await flush(); h.api.stop(); assert.equal(await p, false); assert.equal(h.media[0].paused, true);
});
test('audio file error falls back to TTS and waits for its end', async () => {
  const h = audioHarness({ rejectMedia: true });
  const p = h.api.play({ src: 'missing.mp3', text: '你好' }, .85, { wait: true });
  await flush(); assert.equal(h.utterances.length, 1); assert.equal(h.media[0].paused, true);
  h.utterances[0].onend(); assert.equal(await p, true);
});
test('hidden document cancels pending playback and delayed launch', async () => {
  const h = audioHarness(); h.synth.speaking = true;
  const p = h.api.play({ text: '你好' }, .85, { wait: true });
  assert.ok([...h.timers.values()].some(t => t.ms === 80));
  h.document.hidden = true; h.listeners.visibilitychange();
  assert.equal(await p, false); assert.equal(h.timers.size, 0); assert.equal(h.utterances.length, 0);
});
test('audio does not label Cantonese-only voice inventories as Mandarin', async () => {
  const h = audioHarness({ voices: [{ lang: 'zh-HK' }, { lang: 'yue-HK' }] });
  assert.equal(h.api.voiceState(), 'no');
  assert.equal(await h.api.play({ text: '你好' }, .85, { wait: true }), false);
});

function speakHarness({ getUserMedia, failRecorder = false } = {}) {
  const ui = uiDouble(), records = [], tracks = [], revoked = [], timers = new Map(); let serial = 0;
  class Recorder {
    constructor(stream) { if (failRecorder) throw Error('unsupported codec'); this.state = 'inactive'; this.mimeType = 'audio/webm'; records.push(this); }
    start() { this.state = 'recording'; }
    stop() { this.state = 'inactive'; this.ondataavailable?.({ data: new Blob(['voice']) }); this.onstop?.(); }
  }
  const makeStream = () => { const track = { stopped: false, stop() { this.stopped = true; } }; tracks.push(track); return { getTracks: () => [track] }; };
  const B = { Content: { items: {} }, Audio: { stop() {}, play: () => Promise.resolve(true) }, SRS: {} };
  const c = { document: { addEventListener() {} }, window: { Buzz: B, MediaRecorder: Recorder }, navigator: { mediaDevices: { getUserMedia: getUserMedia || (async () => makeStream()) } }, MediaRecorder: Recorder, Blob,
    URL: { createObjectURL: () => 'blob:local', revokeObjectURL: u => revoked.push(u) },
    setTimeout: (fn, ms) => { timers.set(++serial, { fn, ms }); return serial; }, clearTimeout: id => timers.delete(id), cancelAnimationFrame() {},
  };
  vm.runInNewContext(source('renderers.js'), c);
  B.Render.speak({ ...sample, recall: true, title: 'Recall', prompt: 'Nói từ trí nhớ' }, ui);
  return { ui, records, tracks, revoked, timers, makeStream, el: id => ui.stage.querySelector('#' + id) };
}
test('recall hides model, requires recording and reveal before self-assessment, and records unverified result', async () => {
  const h = speakHarness(); assert.equal(h.el('speechModel').hidden, true);
  await h.el('recBtn').click();
  assert.equal([...h.timers.values()][0].ms, 10000);
  h.el('recBtn').click();
  assert.equal(h.el('playback').hidden, false); assert.equal(h.el('selfAssess').hidden, true);
  h.el('revealSpeech').click(); assert.equal(h.el('selfAssess').hidden, false);
  h.ui.stage.querySelectorAll('[data-v]')[0].click();
  assert.equal(h.ui.finishes[0].verified, false); assert.equal(h.ui.finishes[0].answer, 'same');
  h.ui.dispose(); assert.deepEqual(h.revoked, ['blob:local']); assert.equal(h.tracks[0].stopped, true);
});
test('record-again clears the old clip and assessment until a new clip exists', async () => {
  const h = speakHarness(); h.el('revealSpeech').click();
  await h.el('recBtn').click(); h.el('recBtn').click();
  await h.el('recBtn').click();
  assert.equal(h.el('playback').hidden, true); assert.equal(h.el('selfAssess').hidden, true);
  h.ui.dispose(); assert.equal(h.records[1].state, 'inactive'); assert.equal(h.tracks[1].stopped, true);
});
test('microphone permission resolving after navigation releases acquired tracks', async () => {
  let resolve; const h = speakHarness({ getUserMedia: () => new Promise(r => { resolve = r; }) });
  const p = h.el('recBtn').click(); h.ui.dispose(); resolve(h.makeStream()); await p;
  assert.equal(h.tracks[0].stopped, true); assert.equal(h.records.length, 0);
});
test('recorder setup failure cleans up stream and allows a safe retry', async () => {
  const h = speakHarness({ failRecorder: true }); await h.el('recBtn').click();
  assert.equal(h.tracks[0].stopped, true); assert.match(h.el('recStatus').textContent, /Chưa ghi âm/);
  await h.el('recBtn').click(); assert.equal(h.tracks.length, 2); assert.equal(h.tracks[1].stopped, true);
});

const Connections = require('../dist/js/connections.js');
test('connection setup rejects unsafe URLs and never claims sign-in from a configured endpoint', async () => {
  for (const url of ['javascript:alert(1)', 'http://localhost/mcp', 'https://user:password@example.com/mcp', 'https://example.com/mcp?token=secret']) assert.equal(Connections.endpoint(url), '');
  const nodes = Object.fromEntries(['mcpAddress', 'mcpStatus', 'copyMcp'].map(id => [id, { focus() {}, select() { this.selected = true; } }]));
  const document = { querySelector: s => nodes[s.slice(1)] };
  Connections.mount({}, document); assert.equal(nodes.copyMcp.disabled, true); assert.match(nodes.mcpStatus.textContent, /chưa khả dụng/);
  Connections.mount({ mcpEndpoint: 'https://example.com/api/learning-mcp' }, document);
  assert.equal(nodes.copyMcp.disabled, false); assert.match(nodes.mcpStatus.textContent, /thử yêu cầu một bài học/);
  await nodes.copyMcp.onclick(); assert.equal(nodes.mcpAddress.selected, true);
});

const Pronunciation = require('../dist/js/pronunciation.js');
function contrastHarness({ intro = false } = {}) {
  const ui = uiDouble(), plays = [], step = { ...Pronunciation.build('j-q', () => 0.5)[0], intro };
  const B = { U: { esc: x => String(x), $: (s, r) => r.querySelector(s) }, Audio: { play: (...args) => new Promise(resolve => plays.push({ resolve, args })), stop() {} } };
  Pronunciation.mount(step, ui, B);
  return { ui, plays, step, el: id => ui.stage.querySelector('#' + id) };
}
test('contrast sets are balanced, have valid item IDs and do not modify HSK items', () => {
  const items = Pronunciation.items();
  for (const g of Pronunciation.groups) {
    const steps = Pronunciation.build(g.id, () => 0.25);
    assert.equal(steps.length, 6);
    assert.equal(steps.filter(s => s.answer === 0).length, 3);
    assert.equal(steps.filter(s => s.answer === 1).length, 3);
    assert.equal(new Set(steps.map(s => s.id)).size, 6);
    for (const s of steps) { assert.equal(items[s.itemId].kind, 'phonetic'); assert.equal(s.options[s.answer][1], items[s.itemId].hanzi); }
  }
  assert.deepEqual(Pronunciation.build('unknown'), []);
});
test('contrast requires finished playback, scores once, and never grants points for skips', async () => {
  const h = contrastHarness();
  h.el('contrastAnswer0').onclick(); assert.equal(h.ui.finishes.length, 0);
  let p = h.el('contrastPlay').click();
  assert.equal(h.plays[0].args[2].wait, true);
  h.plays[0].resolve(false); await p;
  assert.equal(h.el('contrastAnswer0').disabled, true);
  p = h.el('contrastSlow').click(); assert.equal(h.plays[1].args[1], 0.7);
  h.plays[1].resolve(true); await p;
  assert.equal(h.el('contrastAnswer0').disabled, false);
  h.el(`contrastAnswer${h.step.answer}`).onclick(); h.el('contrastAnswer0').onclick();
  assert.equal(h.ui.finishes.length, 1); assert.equal(h.ui.finishes[0].correct, true);
  const skipped = contrastHarness(); p = skipped.el('contrastPlay').click(); skipped.el('contrastSkip').click();
  skipped.plays[0].resolve(true); await p;
  assert.deepEqual(skipped.ui.finishes, [{ skipped: true }]);
  assert.equal(skipped.el('contrastAnswer0').disabled, true);
});
test('contrast introduction needs both samples; stale or disposed playback cannot unlock a trial', async () => {
  const h = contrastHarness({ intro: true });
  let p = h.el('contrastSample0').click(); h.plays[0].resolve(true); await p;
  assert.equal(h.el('contrastBegin').disabled, true);
  p = h.el('contrastSample1').click(); h.plays[1].resolve(true); await p;
  h.el('contrastBegin').click(); assert.ok(h.el('contrastPlay'));
  p = h.el('contrastPlay').click();
  const newer = h.el('contrastSlow').click(); h.plays[2].resolve(true); await p;
  assert.equal(h.el('contrastAnswer0').disabled, true);
  h.ui.dispose(); h.plays[3].resolve(true); await newer;
  assert.equal(h.el('contrastAnswer0').disabled, true); assert.equal(h.ui.finishes.length, 0);
});
test('contrast labels the actual playback source when recording falls back to device speech', async () => {
  const h = contrastHarness(), p = h.el('contrastPlay').click();
  const onSource = h.plays[0].args[2].onSource;
  onSource('recording'); assert.match(h.el('contrastSource').textContent, /Bản thu/);
  onSource('device'); assert.match(h.el('contrastSource').textContent, /thiết bị/);
  h.plays[0].resolve(true); await p;
});
test('curated shadow chunks cover the whole utterance and every chunk gates the next stage', async () => {
  for (const s of Pronunciation.sentences) assert.ok(Shadow.chunksFor(s).length >= 2);
  const s = Pronunciation.sentences[0], h = shadowHarness(Shadow.asStep(s, s.meaning));
  let p = h.el('shadowPlay').click(); h.plays[0].resolve(true); await p; h.el('shadowNext').click();
  assert.match(h.ui.stage.innerHTML, /我想要/);
  p = h.el('shadowSlow').click(); assert.equal(h.plays[1].args[0].text, '我想要'); h.plays[1].resolve(true); await p;
  assert.equal(h.el('shadowNext').disabled, true);
  h.el('shadowChunkNext').click();
  p = h.el('shadowPlay').click(); assert.equal(h.plays[2].args[0].text, '一碗面'); h.plays[2].resolve(true); await p;
  assert.equal(h.el('shadowNext').disabled, false); h.el('shadowNext').click();
  p = h.el('shadowPlay').click(); assert.equal(h.plays[3].args[0].text, s.hanzi); h.plays[3].resolve(true); await p;
  h.el('shadowNext').click(); assert.equal(h.recalls[0].recall, true); assert.equal(h.ui.finishes.length, 0);
  assert.equal(Shadow.chunksFor({ ...s, chunks: [{ hanzi: '错', pinyin: 'cuò' }] }).length, 1, 'mismatched boundaries fall back to the full sentence');
});
test('changing a shadow chunk cancels its pending completion', async () => {
  const h = shadowHarness(Shadow.asStep(Pronunciation.sentences[0], 'mì'));
  let p = h.el('shadowPlay').click(); h.plays[0].resolve(true); await p; h.el('shadowNext').click();
  p = h.el('shadowPlay').click(); h.el('shadowChunkNext').click(); h.plays[1].resolve(true); await p;
  p = h.el('shadowPlay').click(); h.plays[2].resolve(true); await p;
  assert.equal(h.el('shadowNext').disabled, true, 'abandoned first chunk remains unheard');
});
test('recorded audio honors normal/slow rates, preserves pitch, and reports fallback source', async () => {
  const h = audioHarness(), sources = [];
  let p = h.api.play({ src: 'clip.ogg', text: '七' }, 0.7, { wait: true, onSource: s => sources.push(s) });
  await flush(); assert.equal(h.media[0].playbackRate, 0.7); assert.equal(h.media[0].preservesPitch, true);
  assert.deepEqual(sources, ['recording']); h.media[0].onended(); assert.equal(await p, true);
  p = h.api.play({ src: 'clip.ogg', text: '七' }, 1, { wait: true }); await flush();
  assert.equal(h.media[1].playbackRate, 1); h.api.stop(); assert.equal(await p, false);
  const fail = audioHarness({ rejectMedia: true });
  p = fail.api.play({ src: 'missing.ogg', text: '七' }, 1, { wait: true, onSource: s => sources.push(s) });
  await flush(); fail.utterances[0].onstart(); assert.equal(sources.at(-1), 'device'); fail.utterances[0].onend(); assert.equal(await p, true);
});

const Recall = require('../dist/js/recall.js');
const recallStore = require('../dist/js/store.js');
const day = 86400000;

test('every destination has three catalogue targets, translated learning models, matching clips and two distinct cloze contexts', () => {
  const crypto = require('node:crypto');
  const catalog = require('../dist/content/hsk-catalog.json').words;
  const manifest = require('../content/curriculum/recall-audio.json');
  const clips = new Set(), sentences = new Set();
  assert.equal(Recall.words.size, 27);
  for (let level = 1; level <= 9; level++) {
    const [intro, ...questions] = Recall.session(level, recallStore.emptyState(), 100);
    assert.equal(questions.length, 3);
    assert.equal(intro.type, 'recallIntro');
    for (const q of questions) {
      const w = q.word, band = level < 7 ? String(level) : '7-9';
      assert.ok(catalog.some(entry => entry.band === band && entry.hanzi === w.hanzi && entry.pinyin === w.pinyin), w.hanzi);
      assert.ok(w.model.includes(w.hanzi) && w.vi && w.translation);
      const name = path.basename(w.audio.src, '.mp3');
      assert.equal(manifest[name].textSha256, crypto.createHash('sha256').update(w.model).digest('hex'));
      assert.equal(manifest[name].file, name + '.mp3');
      assert.ok(fs.statSync(path.join(__dirname, '../dist', w.audio.src)).size > 2000);
      clips.add(w.audio.src);
      for (const [prompt, translation] of w.prompts) {
        assert.equal(prompt.split('_').length, 2);
        assert.ok(!prompt.includes(w.hanzi) && translation);
        sentences.add(prompt.replace('_', w.hanzi));
      }
      sentences.add(w.model);
    }
  }
  assert.equal(clips.size, 27);
  assert.equal(sentences.size, 81);
});

test('recall accepts marked, numeric, spaced and decomposed pinyin or Hanzi and distinguishes a missing tone', () => {
  const w = Recall.words.get('recall-采购');
  for (const input of ['采购', ' cǎigòu ', 'CAI3 GOU4', 'cai3gou4', 'cǎigòu'.normalize('NFD')]) assert.equal(Recall.judge(w, input), 'correct');
  for (const input of ['caigou', 'cai2gou4']) assert.equal(Recall.judge(w, input), 'tone');
  for (const input of ['', '成本', 'cai3gou44', 'cai3guo4']) assert.equal(Recall.judge(w, input), 'different');
  assert.match(Recall.toneFeedback(w, 'cai2gou4'), /^cǎi \(thanh 3/);
  assert.ok(!Recall.toneFeedback(w, 'cai2gou4').includes('gòu'));
  const duo = Recall.words.get('recall-多少');
  for (const input of ['duo1shao5', 'duo1shao', 'duōshǎo']) assert.equal(Recall.judge(duo, input), 'correct');
});

test('context sessions prioritize due words and teach only new ones, alternating prompts even in early practice', () => {
  const now = day, state = recallStore.emptyState();
  const first = Recall.session(1, state, now);
  const [, cup, water, price] = first;
  state.cards[cup.itemId + ':recall'] = { dueAt: now + day };
  state.cards[price.itemId + ':recall'] = { dueAt: now };
  state.attempts = [cup, price].map(q => ({ itemId: q.itemId, skill: 'recall', stepId: q.id, createdAt: now - 1 }));
  const next = Recall.session(1, state, now);
  assert.deepEqual(next[0].words.map(w => w.id), [water.itemId]);
  assert.deepEqual(next.slice(1).map(q => q.itemId), [price.itemId, water.itemId]);
  assert.notDeepEqual(next[1].prompt, price.prompt);
  state.cards[water.itemId + ':recall'] = { dueAt: now + day };
  assert.equal(Recall.session(1, state, now).length, 1);
  state.cards[price.itemId + ':recall'].dueAt = now + day;
  assert.deepEqual(Recall.session(1, state, now).map(q => q.itemId), [cup.itemId, water.itemId, price.itemId]);
  assert.equal(Recall.question('missing', null), null);
});

test('delayed recall uses the latest actual response for this target, including retries, through store merge', () => {
  const s = recallStore.createStore({ now: () => day });
  const id = 'recall-水', t = 9 * day;
  assert.equal(Recall.isDelayed([], id, t), false);
  s.recordAttempt({ itemId: id, skill: 'recall', stepId: id + '/0', correct: false, xp: 0 });
  const old = JSON.parse(JSON.stringify(s.state));
  assert.equal(Recall.isDelayed(old.attempts, id, 8 * day - 1), false);
  assert.equal(Recall.isDelayed(old.attempts, id, 8 * day), true);
  const newer = recallStore.createStore({ now: () => 3 * day });
  newer.recordAttempt({ itemId: id, skill: 'recall', stepId: id + '/1', correct: true, retry: true, xp: 0 });
  s.mergeIn(newer.state);
  assert.equal(Recall.isDelayed(s.state.attempts, id, t), false);
  assert.equal(Recall.question(id, Recall.lastAttempt(s.state.attempts, id)).id, id + '/0');
});

test('context input hides the word until grading, shows tone feedback and records a reveal only once', () => {
  for (const [response, expected, cue] of [['bei1', true, 'nhớ đúng từ'], ['bei', false, 'dấu thanh'], [null, false, 'Từ cần nhớ']]) {
    const ui = uiDouble(), B = { Content: {}, Audio: {}, Recall };
    vm.runInNewContext(source('renderers.js'), { window: { Buzz: B }, document: { addEventListener() {} } });
    ui.setReady = () => {};
    B.Render.contextRecall(Recall.question('recall-杯', null), ui);
    const input = ui.stage.querySelector('#recallAnswer'), reveal = ui.stage.querySelector('#recallReveal');
    assert.ok(!ui.stage.innerHTML.includes('bēi') && !ui.stage.innerHTML.includes('杯'));
    input.value = response || '';
    ui.onCheck();
    if (response == null) { assert.equal(ui.finishes.length, 0); reveal.click(); }
    reveal.onclick(); ui.onCheck();
    assert.equal(ui.finishes.length, 1);
    assert.equal(ui.finishes[0].correct, expected);
    assert.match(ui.stage.querySelector('#recallFeedback').innerHTML, new RegExp(cue));
  }
});

test('voice handoff uses the chosen HSK scene and provider, even without MCP or clipboard access', async () => {
  const voice = require('../dist/js/voice-practice.js');
  const nodes = Object.fromEntries(['voiceProvider', 'voiceLevel', 'voiceGoal', 'voicePrompt', 'voiceHow', 'voiceStatus', 'openVoice', 'connectorSetup', 'copyVoice']
    .map(id => [id, { focus() {}, select() { this.selected = true; }, appendChild() {} }]));
  const doc = { querySelector: sel => nodes[sel.slice(1)], createElement: () => ({}) };
  const copied = [];
  nodes.voiceProvider.value = 'chatgpt';
  const open = Connections.mountVoice(doc, { writeText: async t => copied.push(t) }, voice, { mcpEndpoint: 'https://example.org/api/learning-mcp' });
  open(7);
  assert.match(nodes.voicePrompt.value, /level=7/);
  assert.match(nodes.voicePrompt.value, /共识/);
  assert.equal(nodes.openVoice.href, 'https://chatgpt.com/');
  await nodes.copyVoice.onclick();
  assert.deepEqual(copied, [nodes.voicePrompt.value]);
  nodes.voiceProvider.value = 'claude'; nodes.voiceProvider.onchange();
  assert.equal(nodes.openVoice.href, 'https://claude.ai/');
  nodes.voiceProvider.value = 'gemini'; nodes.voiceProvider.onchange();
  assert.equal(nodes.openVoice.href, 'https://gemini.google.com/');
  assert.ok(!nodes.voicePrompt.value.includes('buzzlingo_get_voice_scenario'));
  assert.match(nodes.voicePrompt.value, /阅览室/);
  assert.equal(nodes.voiceStatus.textContent, '');
  const offline = Connections.mountVoice(doc, undefined, voice, {});
  nodes.voiceProvider.value = 'chatgpt'; offline(undefined);
  assert.match(nodes.voicePrompt.value, /你好！你想喝什么/);
  assert.ok(!nodes.voicePrompt.value.includes('buzzlingo_get_voice_scenario'));
  await nodes.copyVoice.onclick();
  assert.equal(nodes.voicePrompt.selected, true);
});

test('a silent system voice falls back and a required exercise waits for the fallback to end', async () => {
  const h = audioHarness(), sources = [];
  let start, end;
  h.buzz.MandarinFallback = { unlock() {}, stop() {}, speak(text, rate, onStart, done) {
    assert.equal(text, '谢谢'); start = onStart; end = done;
  } };
  const p = h.api.play({ text: '谢谢' }, .8, { wait: true, onSource: s => sources.push(s) });
  let settled = false;
  p.then(() => { settled = true; });
  [...h.timers.values()].find(timer => timer.ms === 2200).fn();
  assert.equal(h.utterances[0].onend, null);
  start(); await flush();
  assert.deepEqual(sources, ['offline']); assert.equal(settled, false);
  end(true); assert.equal(await p, true);
});

test('a bundled clip plays without a system voice and remains interruptible', async () => {
  const h = audioHarness({ voices: [{lang: 'en-US'}] });
  h.buzz.lessonRecordings = { '女': 'test' };
  const p = h.api.play({ text: '女' }, .55, { wait: true });
  await flush();
  assert.equal(h.media[0].src, 'assets/audio/lessons/test.mp3');
  assert.equal(h.media[0].playbackRate, .55);
  h.api.stop(); assert.equal(await p, false);
  assert.equal(h.utterances.length, 0);
});

test('an immediate speech end without a start retries through the bundled Mandarin voice', async () => {
  const h = audioHarness();
  let end;
  h.buzz.MandarinFallback = { unlock() {}, stop() {}, speak(text, rate, start, done) {
    assert.equal(text, '我喝茶。'); start(); end = done;
  } };
  const result = h.api.play({ text: '我喝茶。' }, .85, { wait: true });
  h.utterances[0].onend();
  assert.equal(typeof end, 'function');
  end(false);
  assert.equal(await result, false);
});

test('cancelling a polyphone fallback never starts a stale device voice', async () => {
  const h = audioHarness({ rejectMedia: true });
  let complete;
  h.buzz.wordRecordings = { '还': { 'huán': 'clip' } };
  h.buzz.wordAlternatives = { clip: 'huan2' };
  h.buzz.MandarinFallback = {
    unlock() {}, stop() { complete(false); }, speak(text, rate, start, done) { complete = done; },
  };
  const first = h.api.play({ text: '还', pinyin: 'huán' }, .8, { wait: true });
  await flush();
  h.api.stop();
  assert.equal(await first, false);
  assert.equal(h.utterances.length, 0);
  const next = h.api.play({ text: '还', pinyin: 'huán' }, .8, { wait: true });
  await flush();
  complete(false);
  assert.equal(h.utterances.length, 1);
  h.utterances[0].onstart();
  h.utterances[0].onend();
  assert.ok(await next);
});
