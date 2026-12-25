import { copyFileSync, mkdirSync } from 'node:fs';

const lib = new URL('../lib/', import.meta.url);
mkdirSync(lib, { recursive: true });
copyFileSync(new URL('../../../scripts/lib/support-claims.mjs', import.meta.url), new URL('support-claims.mjs', lib));
