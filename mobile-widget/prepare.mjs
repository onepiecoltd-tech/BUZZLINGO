// Materialize native assets from the same checked-in catalogue and PR #16 audio.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { runInNewContext } from 'node:vm';
import { createHash } from 'node:crypto';
import { publicCloudConfig } from './cloud-config.mjs';
const here = dirname(fileURLToPath(import.meta.url));
const root = dirname(here), dist = join(root, 'dist');
for (const script of ['build-rescue-assets.mjs', 'build-word-audio.mjs'])
  execFileSync(process.execPath, [join(root, 'tools', script)], { stdio: 'inherit' });
const read = p => readFileSync(join(dist, p), 'utf8');
const { words, counts } = JSON.parse(read('content/hsk-catalog.json'));
const ctx = { window: {} };
runInNewContext(read('js/word-recordings.js'), ctx);
const bank = ctx.window.Buzz.wordRecordings;
const seen = new Set(), files = new Set(), bands = {};
const catalog = words.map(w => {
  const key = w.reading.toLowerCase().normalize('NFC').replace(/[^\p{L}]/gu, '');
  const entry = bank[w.word];
  const audio = typeof entry === 'string' ? entry : entry?.[key];
  if (!/^[0-9a-f]{16}$/.test(audio || '') || seen.has(w.id) || !w.vi || !w.examples?.[0]?.zh) throw Error('Invalid entry: ' + w.id);
  const bytes = readFileSync(join(dist, 'assets/audio/words', audio + '.mp3'));
  if (createHash('sha256').update(bytes).digest('hex').slice(0, 16) !== audio) throw Error('Bad recording: ' + w.id);
  seen.add(w.id); files.add(audio); bands[w.band] = (bands[w.band] || 0) + 1;
  return { id:w.id, band:w.band, hanzi:w.word, pinyin:w.reading, vi:w.vi, example:w.examples[0].zh, translation:w.examples[0].translation || '', audio };
});
if (catalog.length !== 11092 || JSON.stringify(bands) !== JSON.stringify(counts)) throw Error('Unexpected HSK coverage');
const out = join(here,'generated');
rmSync(out,{recursive:true,force:true});
const shared = join(out,'shared'), audio = join(out,'audio');
mkdirSync(shared,{recursive:true}); mkdirSync(audio,{recursive:true});
writeFileSync(join(shared,'catalog.json'),JSON.stringify(catalog));
writeFileSync(join(shared,'cloud.json'),JSON.stringify(publicCloudConfig(read('js/config.js'))));
for (const name of files) copyFileSync(join(dist,'assets/audio/words',name+'.mp3'),join(audio,name+'.mp3'));
for (const file of ['HSK-CARDS-CREDITS.txt','HSK30-LICENSE.txt']) copyFileSync(join(dist,'content',file),join(shared,file));
// Standing frame from each original lossless rescue sprite; no redrawing.
execFileSync(process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3'),[join(here,'crop-mascots.py'),dist,shared],{stdio:'inherit'});
console.log(`Prepared ${catalog.length} HSK entries / ${files.size} distinct offline recordings.`);
