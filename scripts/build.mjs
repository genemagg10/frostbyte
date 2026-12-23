import { cpSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

for (const name of ['index.html', 'css', 'js', 'vendor', 'ATTRIBUTION.md', 'README.md']) {
  const src = join(root, name);
  if (existsSync(src)) cpSync(src, join(dist, name), { recursive: true });
}

console.log('Built static dist/ with relative paths');
