import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../../../', import.meta.url);
const lib = new URL('../lib/', import.meta.url);
export const MODULES = ['lighthouse', 'axe', 'har', 'headers', 'bundle', 'trace', 'logs', 'errors'];

mkdirSync(lib, { recursive: true });
for (const m of MODULES) copyFileSync(new URL(`src/assets/js/tools/${m}.mjs`, root), new URL(`${m}.mjs`, lib));
const read = (p) => JSON.parse(readFileSync(new URL(p, root), 'utf8'));
const map = read('lib/tool-cases.json');
const cases = Object.fromEntries(MODULES.filter((m) => map[m]).map((m) => [m, map[m]]));
writeFileSync(new URL('cases.json', lib), JSON.stringify({ ...cases, signatures: read('lib/log-signatures.json'), errors: read('lib/error-messages.json') }, null, 2) + '\n');
