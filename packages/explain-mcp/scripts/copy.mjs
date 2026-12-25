import { cpSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const explain = new URL('../../explain/', import.meta.url);
const out = new URL('../explain/', import.meta.url);
execFileSync(process.execPath, [fileURLToPath(new URL('scripts/copy.mjs', explain))], { stdio: 'inherit' });
rmSync(out, { recursive: true, force: true });
for (const f of ['index.js', 'guard.js', 'lib']) cpSync(new URL(f, explain), new URL(f, out), { recursive: true });
