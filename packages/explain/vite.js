import { gzipSync } from 'node:zlib';
import { matcher, chainOf, short, FORBID_TEXT, EAGER_TEXT } from './guard.js';

const CASE = 'https://frontendcasebook.com';

export function bundleGuard({ forbid = [], eagerKb } = {}) {
  const match = matcher(forbid);
  return {
    name: 'casebook-bundle-guard',
    apply: 'build',
    generateBundle(_, bundle) {
      const chunks = Object.values(bundle).filter((c) => c.type === 'chunk');
      const errors = [];
      const hits = new Map();
      for (const c of chunks) {
        for (const [id, m] of Object.entries(c.modules)) {
          const p = m.renderedLength > 0 && match(id);
          if (p) hits.set(p, new Set([...(hits.get(p) ?? []), id]));
        }
      }
      const importersOf = (id) => {
        const i = this.getModuleInfo(id);
        return i ? [...i.importers, ...i.dynamicImporters] : [];
      };
      for (const [p, ids] of hits) {
        const [first] = ids;
        const t = FORBID_TEXT(p, ids.size);
        errors.push(`${t.title}\n  Imported through: ${chainOf(first, importersOf).map(short).join(' → ')}\n  ${t.fix}\n  ${CASE}/bundle-analyzer-chunk/`);
      }
      if (eagerKb) {
        const byFile = new Map(chunks.map((c) => [c.fileName, c]));
        const initial = new Set();
        const walk = (c) => {
          if (!c || initial.has(c)) return;
          initial.add(c);
          for (const f of c.imports) walk(byFile.get(f));
        };
        for (const c of chunks) if (c.isEntry) walk(c);
        const kb = Math.round([...initial].reduce((n, c) => n + gzipSync(c.code).length, 0) / 1024);
        if (kb > eagerKb) {
          const t = EAGER_TEXT(kb, eagerKb, true);
          errors.push(`${t.title}\n  Chunks: ${[...initial].map((c) => c.fileName).join(', ')}\n  ${t.fix}\n  ${CASE}/bundle-budget-ci-gate/`);
        }
      }
      if (errors.length) this.error(errors.join('\n\n'));
    },
  };
}
