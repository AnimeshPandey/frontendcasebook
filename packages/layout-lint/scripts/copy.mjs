import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../../../', import.meta.url);
const lib = new URL('../lib/', import.meta.url);
mkdirSync(lib, { recursive: true });
for (const m of ['overflow', 'overflow-detective', 'fixtures']) copyFileSync(new URL(`src/assets/js/tools/${m}.mjs`, root), new URL(`${m}.mjs`, lib));
const map = JSON.parse(readFileSync(new URL('lib/tool-cases.json', root), 'utf8'));
writeFileSync(new URL('cases.json', lib), JSON.stringify(map.overflow, null, 2) + '\n');
