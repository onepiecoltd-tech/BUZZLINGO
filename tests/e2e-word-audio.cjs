// Browser codec audit and mobile playback checks. Run after npm run build.
const { chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/npm-tools/node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../dist');
const words = require('../dist/content/hsk-catalog.json').words;

async function audit(page, sources) {
  const failures = [];
  let minPeak = 1, minDuration = Infinity;
  await page.evaluate(() => { window.decoder = new OfflineAudioContext(1, 1, 24000); });
  for (let start = 0; start < sources.length; start += 100) {
    const batch = sources.slice(start, start + 100).map(src => [
      src, fs.readFileSync(path.join(root, src)).toString('base64'),
    ]);
    const checks = await page.evaluate(async items => Promise.all(items.map(async ([src, base64]) => {
      try {
        const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
        const decoded = await window.decoder.decodeAudioData(bytes.buffer);
        const pcm = decoded.getChannelData(0);
        let peak = 0, energy = 0, active = 0;
        for (const v of pcm) {
          peak = Math.max(peak, Math.abs(v));
          energy += v * v;
          if (Math.abs(v) > .01) active++;
        }
        const rms = Math.sqrt(energy / pcm.length);
        return { src, peak, rms, active, duration: decoded.duration,
          ok: peak > .05 && rms > .006 && active > 720 && decoded.duration >= .20 };
      } catch (error) { return { src, error: String(error), ok: false }; }
    })), batch);
    for (const check of checks) {
      if (!check.ok) failures.push(check);
      else {
        minPeak = Math.min(minPeak, check.peak);
        minDuration = Math.min(minDuration, check.duration);
      }
    }
  }
  console.log({ decoded: sources.length - failures.length, minPeak, minDuration, failures: failures.slice(0, 10) });
  assert.equal(failures.length, 0, 'Silent, truncated or undecodable MP3s');
}

async function checkPlayback(page) {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    // A phone without a Mandarin voice must still reach the MP3 ended event.
    Object.defineProperty(window, 'speechSynthesis', { value: {
      getVoices: () => [{ lang: 'en-US' }], cancel() {}, addEventListener() {},
    } });
    window.finished = [];
    const NativeAudio = window.Audio;
    window.Audio = function (src) {
      const audio = new NativeAudio(src);
      audio.addEventListener('ended', () => window.finished.push([src, audio.playbackRate, audio.currentTime]));
      return audio;
    };
  });
  await page.route('**/*', async route => {
    const u = new URL(route.request().url());
    if (u.hostname !== 'buzzlingo.test') return route.abort();
    const file = path.resolve(root, '.' + (u.pathname === '/' ? '/index.html' : u.pathname));
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) return route.fulfill({ status: 404 });
    return route.fulfill({ path: file });
  });
  await page.goto('https://buzzlingo.test/');
  await page.fill('#obName', 'Lan');
  await page.click('#onboardForm button[type=submit]');
  await page.locator('button[data-go="path"]:visible').first().click();
  await page.click('#loadCatalog');
  await page.waitForSelector('#hourlyCard [data-reading]');
  const list = await page.evaluate(items => items.map(({ word, reading }) => {
    const old = Buzz.lessonRecordings[word];
    return old ? 'assets/audio/lessons/' + old + '.mp3'
      : 'assets/audio/words/' + Buzz.Audio.wordClip(word, reading) + '.mp3';
  }), words.map(({ word, reading }) => ({ word, reading })));
  assert.equal(list.length, 11092);
  assert.ok(list.every(src => fs.existsSync(path.join(root, src))));
  console.log('Resolved', list.length, 'catalogue entries to', new Set(list).size, 'local MP3s.');
  const completed = [];
  async function play(button) {
    const n = completed.length;
    const text = await button.getAttribute('data-model'), pinyin = await button.getAttribute('data-reading');
    const expected = list[words.findIndex(w => w.word === text && w.reading === pinyin)];
    assert.ok(expected, text + ' ' + pinyin);
    const speed = await button.getAttribute('data-slow') === null ? .9 : .65;
    await button.click();
    await page.waitForFunction(i => window.finished.length > i, n, { timeout: 12000 });
    const [src, rate, length] = await page.evaluate(i => window.finished[i], n);
    assert.equal(src, expected);
    assert.equal(rate, speed);
    assert.ok(length > .1);
    completed.push(src);
  }
  for (let level = 1; level <= 9; level++) {
    await page.click('#levelTabs [data-lv="' + level + '"]');
    await play(page.locator('#hourlyCard [data-reading]:not([data-slow])'));
    await play(page.locator('#catalogResults [data-reading][data-slow]').first());
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  }
  await page.click('#levelTabs [data-lv="1"]');
  await page.fill('#catalogSearch', '还');
  for (const pinyin of ['hái', 'huán']) {
    await play(page.locator('#catalogResults [data-model="还"][data-reading="' + pinyin + '"]:not([data-slow])'));
  }
  assert.notEqual(completed.at(-1), completed.at(-2));
  await page.fill('#catalogSearch', '喝');
  await page.click('#catalogPractice');
  await page.click('#catalogDrillAudio');
  await page.waitForFunction(() => document.querySelector('#catalogDrillStatus').textContent.includes('Đã phát mẫu'));
  // Force a bad response for a fresh word and check the real bundled eSpeak path.
  await page.route('**/assets/audio/words/*.mp3', route => route.fulfill({ status: 404 }));
  const fallback = await page.evaluate(async () => {
    const sources = [];
    const ok = await Buzz.Audio.play({ text: '做证', pinyin: 'zuòzhèng' }, .85,
      { wait: true, onSource: s => sources.push(s) });
    return { ok, sources };
  });
  assert.deepEqual(fallback, { ok: true, sources: ['offline'] });
  assert.deepEqual(errors, []);
  console.log('Completed', completed.length, 'normal/slow playbacks, drill audio and missing-file fallback.');
  return list;
}

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  try {
    const page = await browser.newPage({ viewport: { width: 375, height: 800 } });
    const selected = await checkPlayback(page);
    const directory = 'assets/audio/words/';
    const all = fs.readdirSync(path.join(root, directory)).filter(f => f.endsWith('.mp3')).map(f => directory + f);
    await audit(page, [...new Set([...all, ...selected])]);
  } finally { await browser.close(); }
}
if (require.main === module) main().catch(error => { console.error(error); process.exitCode = 1; });
module.exports = { audit };
