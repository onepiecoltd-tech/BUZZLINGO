// The pinned Emscripten package stores all languages in one indexed file.
// Keep the shared phonemes, Mandarin dictionary and English for mixed-script text.
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
const source = new URL('../node_modules/@echogarden/espeak-ng-emscripten/', import.meta.url);
const dest = new URL('../dist/vendor/mandarin/', import.meta.url);
await mkdir(dest, { recursive: true });
const [loader, data] = await Promise.all([
  readFile(new URL('espeak-ng.js', source), 'utf8'),
  readFile(new URL('espeak-ng.data', source)),
]);
const entry = /loadPackage\((\{files:\[.*?\],remote_package_size:\d+\})\)/.exec(loader);
if (!entry) throw new Error('Missing eSpeak data index');
const metadata = JSON.parse(entry[1].replace(/([{,])(\w+):/g, '$1"$2":'));
if (metadata.remote_package_size !== data.length) throw new Error('Incomplete eSpeak data');
const files = [], parts = [];
let size = 0;
for (const file of metadata.files) {
  if (file.filename.endsWith('_dict') && !/\/(cmn|en)_dict$/.test(file.filename)) continue;
  const bytes = data.subarray(file.start, file.end);
  parts.push(bytes);
  files.push({ ...file, start: size, end: size + bytes.length });
  size += bytes.length;
}
if (!files.some(file => file.filename.endsWith('/cmn_dict'))) throw new Error('Missing Mandarin dictionary');
await Promise.all([
  writeFile(new URL('espeak-ng.js', dest), loader.replace(entry[1], () => JSON.stringify({ files, remote_package_size: size }))),
  writeFile(new URL('espeak-ng.data', dest), Buffer.concat(parts)),
  ...['COPYING', 'README.md'].map(file => cp(new URL(file, source), new URL(file, dest))),
]);
console.log('Mandarin fallback prepared (' + size + ' bytes of voice data)');
