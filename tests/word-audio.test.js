const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createHash } = require('node:crypto');
const catalogue = require('../dist/content/hsk-catalog.json');
const manifest = require('../content/word-audio/index.json');
const QBank = require('../dist/js/qbank.js');
const root = path.resolve(__dirname, '../dist');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

function harness() {
  const media = [], events = {};
  class Audio {
    constructor(src) { this.src = src; media.push(this); }
    play() { return Promise.resolve(); }
    pause() { this.paused = true; }
  }
  const ctx = { window: {}, document: { addEventListener: (name, fn) => { events[name] = fn; } },
    Audio, setTimeout, clearTimeout };
  for (const file of ['lesson-recordings', 'word-recordings', 'audio']) {
    vm.runInNewContext(read('js/' + file + '.js'), ctx);
  }
  return { B: ctx.window.Buzz, events, media, ctx };
}

test('all HSK 1–9 words select local MP3s without any browser speech service', async () => {
  const { B, media } = harness();
  const html = read('index.html');
  assert.ok(html.includes('js/word-recordings.js') && html.indexOf('js/word-recordings.js') < html.indexOf('js/audio.js'));
  const files = new Set(), bands = {};
  for (const w of catalogue.words) {
    const clip = B.Audio.wordClip(w.word, w.reading);
    assert.match(clip, /^[0-9a-f]{16}$/, w.id);
    const done = B.Audio.play({ text: w.word, pinyin: w.reading }, .9, { wait: true });
    const player = media.pop();
    const fromLesson = B.lessonRecordings[w.word];
    const expected = fromLesson ? 'lessons/' + fromLesson : 'words/' + clip;
    assert.equal(player.src, 'assets/audio/' + expected + '.mp3', w.id);
    files.add(player.src);
    player.onended();
    assert.ok(await done);
    bands[w.band] = (bands[w.band] || 0) + 1;
  }
  assert.deepEqual(bands, catalogue.counts);
  for (const file of files) assert.ok(fs.statSync(path.join(root, file)).size > 1000, file);
});

test('every lesson reading and every glossary entry has a clip, including supplemental characters', () => {
  const { B, ctx } = harness();
  vm.runInNewContext(read('js/content.js'), ctx);
  for (let i = 1; i <= 9; i++) vm.runInNewContext(read('content/hsk' + i + '.js'), ctx);
  const unique = new Set();
  for (const pack of [...ctx.window.BuzzPacks, B.Content]) {
    for (const item of Object.values(pack.items)) {
      if (item.kind === 'sentence') continue;
      const key = B.Audio.wordClip(item.hanzi, item.pinyin);
      assert.ok(key, item.id);
      unique.add(key);
    }
    for (const lesson of Object.values(pack.lessons)) {
      for (const g of lesson.glossary || []) {
        assert.ok(B.Audio.wordClip(g.hanzi.split('|')[0], g.pinyin), g.id);
      }
    }
  }
  for (const w of catalogue.words) unique.add(B.Audio.wordClip(w.word, w.reading));
  assert.equal(unique.size, manifest.banks.reduce((n, b) => n + b.frames.length, 0));
  for (const name of unique) {
    const bytes = fs.readFileSync(path.join(root, 'assets/audio/words', name + '.mp3'));
    assert.equal(bytes.length % 144, 0, name);
    assert.equal(createHash('sha256').update(bytes).digest('hex').slice(0, 16), name);
  }
});

test('same Hanzi can have distinct readings in drills and listening questions', () => {
  const { B } = harness();
  for (const [text, first, second] of [
    ['还', 'hái', 'huán'], ['得', 'de', 'děi'], ['得', 'dé', 'de'], ['看', 'kàn', 'kān'],
    ['行', 'xíng', 'háng'], ['好', 'hǎo', 'hào'], ['重', 'chóng', 'zhòng'], ['拧', 'níng', 'nǐng'],
  ]) {
    const a = B.Audio.wordClip(text, first), b = B.Audio.wordClip(text, second);
    assert.ok(a && b && a !== b, text);
    assert.equal(B.Audio.wordClip(text, first.toUpperCase().normalize('NFD')), a);
    assert.equal(B.Audio.wordClip(text), null);
    assert.equal(B.Audio.wordClip(text, 'unknown'), null);
    assert.equal(B.lessonRecordings[text], undefined, 'No unqualified lesson clip may mask a contrast');
  }
  const ctx = { window: { BuzzPacks: [] } };
  vm.runInNewContext(read('content/hsk1.js'), ctx);
  const pack = ctx.window.BuzzPacks[0];
  const qb = QBank.create(pack);
  const items = Object.values(pack.items).filter(i => i.hanzi === '还');
  assert.equal(items.length, 2);
  for (const item of items) {
    const question = qb.generate(item.id, 'audio', { pool: Object.keys(pack.items) });
    assert.equal(question.audio.pinyin, item.pinyin);
  }
});

test('word playback cancels on background or a new tap, even with no system TTS', async () => {
  const { B, media, events, ctx } = harness();
  const first = B.Audio.play({ text: '还', pinyin: 'hái' }, 1, { wait: true });
  const next = B.Audio.play({ text: '还', pinyin: 'huán' }, .65, { wait: true });
  assert.equal(await first, false);
  assert.ok(media[0].paused);
  assert.notEqual(media[0].src, media[1].src);
  assert.equal(media[1].playbackRate, .65);
  ctx.document.hidden = true;
  events.visibilitychange();
  assert.equal(await next, false);
  assert.ok(media[1].paused);
});

test('missing MP3 falls back once, completion is only reported when the alternative finishes', async () => {
  const { B, media } = harness();
  let end;
  const sources = [];
  B.MandarinFallback = {
    unlock() {}, stop() {},
    speak(text, rate, start, done) {
      assert.equal(text, '做证');
      assert.equal(rate, .65);
      start(); end = done;
    },
  };
  let settled = false;
  const result = B.Audio.play({ text: '做证', pinyin: 'zuòzhèng' }, .65,
    { wait: true, onSource: s => sources.push(s) }).then(ok => { settled = true; return ok; });
  media[0].onerror();
  await Promise.resolve();
  assert.equal(settled, false);
  assert.deepEqual(sources, ['offline']);
  end(true);
  assert.ok(await result);
});

test('a failed MP3 retains the selected reading of 还 in the Mandarin fallback', async () => {
  const { B, media } = harness();
  const spoken = [];
  B.MandarinFallback = {
    unlock() {}, stop() {},
    speak(phrase, rate, start, done) { spoken.push(phrase); start(); done(true); },
  };
  for (const pinyin of ['hái', 'huán']) {
    const pending = B.Audio.play({ text: '还', pinyin }, .9, { wait: true });
    media.at(-1).onerror();
    assert.ok(await pending);
  }
  assert.deepEqual(spoken, ['hai2', 'huan2']);
});
