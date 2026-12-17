// Stable order for the catalogue, then additional pronunciations used in lessons.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { runInNewContext } from 'node:vm';
import { pathToFileURL } from 'node:url';

export function audioInputs() {
  const read = path => readFileSync(new URL('../dist/' + path, import.meta.url), 'utf8');
  const { words } = JSON.parse(read('content/hsk-catalog.json'));
  const pairs = new Map();
  function add(text, pinyin) {
    const key = pinyin.toLowerCase().normalize('NFC').replace(/[^\p{L}]/gu, '');
    if (!key || !/^\p{Script=Han}+$/u.test(text)) throw Error('Invalid word ' + text);
    pairs.set(text + ':' + key, [text, key]);
  }
  for (const entry of words) add(entry.word, entry.reading);
  const context = { window: { BuzzPacks: [] } };
  runInNewContext(read('js/content.js'), context);
  for (let level = 1; level <= 9; level++) {
    runInNewContext(read('content/hsk' + level + '.js'), context);
  }
  for (const pack of [...context.window.BuzzPacks, context.window.Buzz.Content]) {
    for (const item of Object.values(pack.items)) {
      if (item.kind !== 'sentence') add(item.hanzi, item.pinyin);
    }
  }
  const entries = [...pairs.values()];
  return { entries, sha256: createHash('sha256').update(JSON.stringify(entries)).digest('hex') };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.stdout.write(JSON.stringify(audioInputs()));
}
