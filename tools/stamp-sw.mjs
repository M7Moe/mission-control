// Rewrites the ASSETS list and VERSION in sw.js from the files on disk. Run before deploying.
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const INCLUDE_DIRS = ['css', 'js', 'icons'];
const ROOT_FILES = ['index.html', 'manifest.webmanifest'];

async function walk(dir) {
  const out = [];
  for (const ent of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, ent.name);
    if (ent.isDirectory()) out.push(...(await walk(p)));
    else out.push(p);
  }
  return out;
}

const files = [...ROOT_FILES.map((f) => join(root, f))];
for (const d of INCLUDE_DIRS) files.push(...(await walk(join(root, d))));
const hash = createHash('sha1');
for (const f of files.sort()) hash.update(await readFile(f));
const version = `mc-${hash.digest('hex').slice(0, 10)}`;
const assets = ['./', ...files.map((f) => './' + relative(root, f).split(sep).join('/'))];

const swPath = join(root, 'sw.js');
let sw = await readFile(swPath, 'utf8');
sw = sw.replace(/const VERSION = '[^']*';/, `const VERSION = '${version}';`);
sw = sw.replace(/\/\*ASSETS\*\/[\s\S]*?\/\*END\*\//, `/*ASSETS*/${assets.map((a) => `'${a}'`).join(',')}/*END*/`);
await writeFile(swPath, sw);
console.log(`sw.js stamped: ${version}, ${assets.length} assets`);
