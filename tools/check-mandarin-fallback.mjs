// Optional full voice audit on Node 22.12+ after npm run build.
import { readFileSync } from 'node:fs';
import loadEngine from '../dist/vendor/mandarin/espeak-ng.js';

const root = new URL('../', import.meta.url);
const read = path => JSON.parse(readFileSync(new URL(path, root), 'utf8'));
const { words } = read('dist/content/hsk-catalog.json');
const { alternatives } = read('content/word-audio/index.json');
const engine = await loadEngine();
const speaker = new engine.eSpeakNGWorker();
speaker.set_voice('cmn', '');
speaker.set_rate(145);

function check(text, id) {
  let peak = 0, active = 0, count = 0;
  speaker.synthesize(text, pcm => {
    for (const sample of pcm) {
      const value = Math.abs(sample);
      peak = Math.max(value, peak);
      if (value > 100) active++;
    }
    count += pcm.length;
    return 0;
  });
  if (peak < 500 || active < 550 || count < 1000) throw Error('No usable audio at ' + id);
}

for (const [key, numeric] of Object.entries(alternatives)) {
  const { ipa } = speaker.synthesize_ipa(numeric);
  if (!ipa || ipa.includes('(en)')) throw Error('Unsupported Mandarin reading ' + numeric);
  check(numeric, key);
}
for (const { id, examples } of words) check(examples[0].zh, id);
console.log('Synthesized', Object.keys(alternatives).length, 'alternate readings and', words.length, 'examples.');
