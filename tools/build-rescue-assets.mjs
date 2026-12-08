// Materialize the exact lossless WebP sprite assets from their versioned text parts.
// Node built-ins only: no encoder, network request, package installation, or image edit.
import { readFile, mkdir, writeFile, rename } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = join(root, 'design/rescue/source');
const manifest = JSON.parse(await readFile(join(source, 'manifest.json'), 'utf8'));
if (manifest.version !== 1 || !Array.isArray(manifest.assets) || manifest.assets.length !== 2) {
  throw new Error('Unsupported rescue asset manifest.');
}

for (const asset of manifest.assets) {
  if (!['bap', 'blu'].includes(asset.name) || asset.path !== `dist/assets/rescue/${asset.name}-sprite.webp`) {
    throw new Error('Unexpected rescue asset destination.');
  }
  if (!Array.isArray(asset.parts) || !asset.parts.length || !/^[0-9a-f]{64}$/.test(asset.sha256)) {
    throw new Error(`Invalid manifest entry: ${asset.name}`);
  }
  const names = [...asset.parts].sort();
  if (new Set(names).size !== names.length) throw new Error(`Duplicate parts: ${asset.name}`);
  let encoded = '';
  for (const name of names) {
    if (!new RegExp(`^${asset.name}\\.part-[0-9]{3}\\.b64$`).test(name)) {
      throw new Error(`Unexpected part filename: ${name}`);
    }
    const part = await readFile(join(source, name), 'utf8');
    if (part.length > 65536 || !/^[A-Za-z0-9+/]*={0,2}$/.test(part)) {
      throw new Error(`Invalid base64 part: ${name}`);
    }
    encoded += part;
  }
  const bytes = Buffer.from(encoded, 'base64');
  if (bytes.toString('base64') !== encoded || bytes.length !== asset.bytes) {
    throw new Error(`Invalid decoded length or base64 content: ${asset.name}`);
  }
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  if (sha256 !== asset.sha256) throw new Error(`Checksum mismatch: ${asset.name}`);
  const target = join(root, asset.path);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target + '.tmp', bytes);
  await rename(target + '.tmp', target);
  console.log(`${asset.path}: ${bytes.length} bytes, SHA256 verified`);
}
