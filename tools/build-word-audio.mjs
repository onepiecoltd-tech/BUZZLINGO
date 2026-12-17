// Expand the checked-in MP3 banks at build time. The browser only downloads
// the requested pronunciation, including when the device has no Chinese voice.
import { mkdirSync, readFileSync, writeFileSync, existsSync, readdirSync, unlinkSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { audioInputs } from './word-audio-inputs.mjs';

const input = new URL('../content/word-audio/', import.meta.url);
const output = new URL('../dist/assets/audio/words/', import.meta.url);
const index = JSON.parse(readFileSync(new URL('index.json', input), 'utf8'));
const { entries, sha256 } = audioInputs();
const hash = buffer => createHash('sha256').update(buffer).digest('hex');
if (index.sourceSha256 !== sha256 || entries.length !== index.ids.length) {
  throw Error('Word readings have changed. Rebuild the pronunciation banks before publishing.');
}
const clips = [];
mkdirSync(output, { recursive: true });
for (const [bank, spec] of index.banks.entries()) {
  const file = 'bank-' + String(bank).padStart(2, '0') + '.mp3';
  const data = readFileSync(new URL(file, input));
  if (hash(data) !== spec.sha256) throw Error('Damaged MP3 bank ' + file);
  let offset = 0;
  for (const frames of spec.frames) {
    if (!Number.isInteger(frames) || frames < 10 || frames > 300) throw Error('Invalid frame count in ' + file);
    const clip = data.subarray(offset, offset + frames * 144);
    // MPEG-2 Layer III, 48 kbps, 24 kHz, mono. The first frame is independent.
    for (let j = 0; j < frames * 144; j += 144) {
      if (clip[j] !== 0xff || clip[j+1] !== 0xf3 || clip[j+2] !== 0x64 ||
          (clip[j+3] & 0xc0) !== 0xc0 || (j === 0 && clip[j+4] !== 0)) {
        throw Error('Bad MP3 frame in ' + file + ' at ' + (offset + j));
      }
    }
    offset += clip.length;
    const name = hash(clip).slice(0, 16);
    const path = new URL(name + '.mp3', output);
    if (!existsSync(path) || !readFileSync(path).equals(clip)) writeFileSync(path, clip);
    clips.push(name);
  }
  if (offset !== data.length) throw Error('Incorrect audio offsets in ' + file);
}

const readings = new Map();
for (const [i, [text, pinyin]] of entries.entries()) {
  const id = index.ids[i], clip = clips[id];
  if (!Number.isInteger(id) || !clip) throw Error('Missing pronunciation for ' + text + ' ' + pinyin);
  if (!readings.has(text)) readings.set(text, {});
  readings.get(text)[pinyin] = clip;
}
if (new Set(index.ids).size !== clips.length) throw Error('Unused clip in the word audio banks');
const filenames = new Set(clips);
if (filenames.size !== clips.length) throw Error('Unexpected duplicate audio file');
const numeric = {};
for (const [id, reading] of Object.entries(index.alternatives)) {
  if (!clips[id] || !/^(?:[a-z]+[1-5])+$/.test(reading)) throw Error('Bad alternate reading ' + id);
  numeric[clips[id]] = reading;
}
const lookup = Object.fromEntries([...readings].map(([word, voices]) => {
  const values = Object.values(voices);
  if (new Set(values).size === 1) return [word, values[0]];
  if (values.some(key => !numeric[key])) throw Error('Missing alternate reading for ' + word);
  return [word, voices];
}));
writeFileSync(new URL('../dist/js/word-recordings.js', import.meta.url),
  '(window.Buzz = window.Buzz || {}).wordRecordings = ' + JSON.stringify(lookup) + ';\n' +
  'window.Buzz.wordAlternatives = ' + JSON.stringify(numeric) + ';\n');
// Remove only obsolete generated files when rebuilding in an existing checkout.
for (const file of readdirSync(output)) {
  if (/^[0-9a-f]{16}\.mp3$/.test(file) && !filenames.has(file.slice(0, 16))) unlinkSync(new URL(file, output));
}
console.log('Prepared ' + clips.length + ' Mandarin MP3s for ' + entries.length + ' word / reading pairs.');
