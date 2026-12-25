export const ORDER = ['big-chunk', 'vendor-chunk', 'duplicate', 'one-import', 'side-effects'];
export const DEFAULT_KB = 200;

const SIZES = {
  webpack: { module: 'source size before minification', chunk: 'size of the emitted file' },
  esbuild: { module: 'bytes in the output file', chunk: 'size of the output file' },
  visualizer: { module: 'rendered size before minification', chunk: 'rendered size before minification' },
};

export function packageOf(path) {
  const p = path.replace(/\\/g, '/');
  const i = p.lastIndexOf('node_modules/');
  if (i < 0) return null;
  const rest = p.slice(i + 13).split('/');
  if (!rest[0] || rest[0].startsWith('.')) return null;
  const name = rest[0].startsWith('@') && rest[1] ? `${rest[0]}/${rest[1]}` : rest[0];
  const root = p.slice(0, i + 13) + name;
  const before = p.slice(0, i);
  const flat = name.replace('/', '+');
  let version = null;
  const pnpm = new RegExp(`\\.pnpm/${escape(flat)}@([^/_(]+)[^/]*/$`).exec(before);
  const berry = new RegExp(`/${escape(flat.replace('+', '-'))}-npm-(\\d[^/]*?)-[0-9a-f]{6,}[^/]*/$`).exec(before);
  if (pnpm) version = pnpm[1];
  else if (berry) version = berry[1];
  return { name, version, root };
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const clean = (path) => path.replace(/^\0/, 'virtual:').replace(/ \+ \d+ modules?$/, '').replace(/^\.\//, '').replace(/^\//, '');

function model(format, tool) {
  const modules = new Map();
  const chunks = new Map();
  const mod = (path) => {
    const p = clean(path);
    if (!modules.has(p)) modules.set(p, { path: p, bytes: 0, gzip: null, chunks: new Set(), importers: new Set(), removed: false, inputBytes: null, used: null, provided: null, pkg: packageOf(p) });
    return modules.get(p);
  };
  const chunk = (name) => {
    if (!chunks.has(name)) chunks.set(name, { name, files: [], bytes: 0, gzip: null, initial: false, entry: false, vendor: false, modules: 0 });
    return chunks.get(name);
  };
  return { format, tool, modules, chunks, mod, chunk, notes: [] };
}

function fromWebpack(s) {
  const comps = !Array.isArray(s.modules) && Array.isArray(s.children) && s.children.length ? s.children : [s];
  const m = model('webpack', `webpack ${s.version || comps[0].version || ''}`.trim());
  let modulesSeen = false;
  comps.forEach((c, ci) => {
    const prefix = comps.length > 1 ? `${c.name || ci + 1}: ` : '';
    const assets = new Map((c.assets || []).map((a) => [a.name, a.size]));
    const ids = new Map();
    for (const ch of c.chunks || []) {
      const name = prefix + (ch.names?.[0] || String(ch.id));
      ids.set(ch.id, name);
      const x = m.chunk(name);
      x.files = (ch.files || []).filter((f) => /\.m?js$/.test(f));
      const emitted = x.files.filter((f) => assets.has(f));
      x.bytes = emitted.length ? emitted.reduce((n, f) => n + assets.get(f), 0) : ch.size || 0;
      x.initial = Boolean(ch.initial);
      x.entry = Boolean(ch.entry);
      x.vendor = (ch.idHints || []).includes('vendors') || /vendor/i.test(name);
    }
    let list = c.modules;
    if (!Array.isArray(list)) list = (c.chunks || []).flatMap((ch) => (ch.modules || []).map((x) => ({ ...x, chunks: x.chunks || [ch.id] })));
    if (list.length) modulesSeen = true;
    const inner = new Set();
    for (const top of list) for (const x of top.modules || []) inner.add(x.identifier || x.name);
    const add = (x, chunkIds) => {
      const r = m.mod(x.name);
      r.bytes = Math.max(r.bytes, x.size || 0);
      for (const id of chunkIds) if (ids.has(id)) r.chunks.add(ids.get(id));
      for (const why of x.reasons || []) if (why.moduleName && clean(why.moduleName) !== r.path) r.importers.add(clean(why.moduleName));
      if (Array.isArray(x.providedExports)) r.provided = x.providedExports;
      if (Array.isArray(x.usedExports) || x.usedExports === false) r.used = x.usedExports || [];
      return r;
    };
    for (const top of list) {
      if (typeof top.name !== 'string') continue;
      if (top.modules?.length) {
        for (const x of top.modules) if (typeof x.name === 'string') add(clean(x.name) === clean(top.name) ? { ...x, reasons: [...(x.reasons || []), ...(top.reasons || [])] } : x, x.chunks?.length ? x.chunks : top.chunks || []);
      } else if ((top.chunks || []).length) add(top, top.chunks);
      else if (top.orphan && !inner.has(top.identifier || top.name) && !/^(webpack\/runtime|external |ignored )/.test(top.name)) {
        const r = add(top, []);
        if (!r.chunks.size) {
          r.removed = true;
          r.inputBytes = top.size || 0;
          r.bytes = 0;
        }
      }
    }
  });
  if (!modulesSeen) throw new Error('this stats file has no module list. Run webpack with --json, or set stats: { modules: true, chunkModules: true, reasons: true }.');
  m.notes.push('Chunk sizes are the emitted files, minified if your build minifies. Module sizes are the source each module had before minification, so they add up to more than the chunk.');
  return m;
}

function fromEsbuild(meta) {
  const m = model('esbuild', 'esbuild');
  const outputs = Object.entries(meta.outputs).filter(([f]) => !f.endsWith('.map'));
  const dynamic = new Set(outputs.flatMap(([, o]) => (o.imports || []).filter((i) => i.kind === 'dynamic-import').map((i) => i.path)));
  const initial = new Set();
  const walk = (f) => {
    if (initial.has(f)) return;
    initial.add(f);
    for (const i of meta.outputs[f]?.imports || []) if (i.kind === 'import-statement' && meta.outputs[i.path]) walk(i.path);
  };
  for (const [f, o] of outputs) if (o.entryPoint && !dynamic.has(f)) walk(f);
  for (const [f, o] of outputs) {
    const x = m.chunk(f);
    x.files = [f];
    x.bytes = o.bytes || 0;
    x.entry = Boolean(o.entryPoint);
    x.initial = initial.has(f);
    x.vendor = /vendor/i.test(f);
    for (const [path, part] of Object.entries(o.inputs || {})) {
      if (!part.bytesInOutput) continue;
      const r = m.mod(path);
      r.bytes += part.bytesInOutput;
      r.chunks.add(f);
    }
  }
  for (const [path, input] of Object.entries(meta.inputs)) {
    const r = m.mod(path);
    r.inputBytes = input.bytes ?? null;
    if (!r.chunks.size) r.removed = true;
    for (const i of input.imports || []) if (!i.external && meta.inputs[i.path]) m.mod(i.path).importers.add(r.path);
  }
  m.notes.push('Chunk sizes are the output files. Module sizes are the bytes each module takes up in them, after minification if the build minified.');
  return m;
}

function fromVisualizer(raw) {
  const m = model('visualizer', `rollup-plugin-visualizer${raw.env?.rollup ? `, Rollup ${raw.env.rollup}` : ''}`);
  const metas = raw.nodeMetas;
  const idOf = (uid) => (metas[uid] ? clean(metas[uid].id) : null);
  for (const meta of Object.values(metas)) {
    if (meta.isExternal) continue;
    const r = m.mod(meta.id);
    const parts = Object.entries(meta.moduleParts || {});
    if (!parts.length) r.removed = true;
    for (const [file, partUid] of parts) {
      const part = raw.nodeParts[partUid];
      if (!part) continue;
      r.bytes += part.renderedLength || 0;
      if (part.gzipLength != null) r.gzip = (r.gzip || 0) + part.gzipLength;
      r.chunks.add(file);
      const x = m.chunk(file);
      x.files = [file];
      x.bytes += part.renderedLength || 0;
      if (part.gzipLength != null) x.gzip = (x.gzip || 0) + part.gzipLength;
      x.vendor = /vendor/i.test(file);
    }
    for (const { uid } of meta.importedBy || []) {
      const by = idOf(uid);
      if (by && by !== r.path) r.importers.add(by);
    }
  }
  const statics = new Map();
  for (const meta of Object.values(metas)) {
    const from = [...m.modules.get(clean(meta.id))?.chunks || []];
    for (const imp of meta.imported || []) {
      if (imp.dynamic || !metas[imp.uid]) continue;
      const to = Object.keys(metas[imp.uid].moduleParts || {});
      for (const f of from) for (const t of to) if (f !== t) (statics.get(f) || statics.set(f, new Set()).get(f)).add(t);
    }
  }
  const dynamicTargets = new Set(Object.values(metas).flatMap((meta) => (meta.imported || []).filter((i) => i.dynamic).map((i) => metas[i.uid]?.id)).filter(Boolean));
  const walk = (f) => {
    const x = m.chunks.get(f);
    if (!x || x.initial) return;
    x.initial = true;
    for (const t of statics.get(f) || []) walk(t);
  };
  for (const meta of Object.values(metas)) {
    if (!meta.isEntry || dynamicTargets.has(meta.id)) continue;
    for (const f of Object.keys(meta.moduleParts || {})) {
      m.chunks.get(f).entry = true;
      walk(f);
    }
  }
  m.notes.push(`Sizes are each module's rendered code before minification${raw.options?.gzip ? ', with gzip sizes where the report has them' : ''}. The visualizer does not record the size of the minified file.`);
  return m;
}

export function detect(j) {
  if (Array.isArray(j)) {
    if (j.length && j.every((x) => x && typeof x === 'object' && 'label' in x && ('statSize' in x || 'parsedSize' in x))) throw new Error('this is webpack-bundle-analyzer\'s own JSON, which has sizes but no import graph. Drop the stats.json it reads instead (webpack --json > stats.json).');
    throw new Error('it is a list, not a bundle report.');
  }
  if (!j || typeof j !== 'object') throw new Error('it is not a bundle report.');
  if (j.inputs && j.outputs && typeof j.inputs === 'object') return 'esbuild';
  if (j.nodeParts && j.nodeMetas) return 'visualizer';
  if (Array.isArray(j.modules) || Array.isArray(j.chunks) || (Array.isArray(j.children) && j.children.some((c) => c && (c.modules || c.chunks)))) return 'webpack';
  if (j.lighthouseVersion) throw new Error('this is a Lighthouse report. The Lighthouse explainer reads it.');
  if (j.log?.entries) throw new Error('this is a HAR file. The HAR doctor reads it.');
  if (j.tree && j.version != null) throw new Error(`this is rollup-plugin-visualizer version ${j.version} data without nodeParts and nodeMetas. Version 5 or later with template: 'raw-data' writes them.`);
  const values = Object.values(j);
  if (values.length && values.every((v) => v && typeof v === 'object' && typeof v.file === 'string')) throw new Error('this is Vite\'s manifest.json, which lists output files but not what is inside them. Add rollup-plugin-visualizer with template: \'raw-data\' and drop the JSON it writes.');
  throw new Error('it is JSON, but not a webpack stats file, an esbuild metafile or rollup-plugin-visualizer raw data.');
}

export function readBundle(text) {
  const t = text.replace(/^\uFEFF/, '').trimStart();
  if (!t) throw new Error('the file is empty.');
  if (t.startsWith('<')) throw new Error('it is HTML, such as the visualizer\'s treemap page. Set template: \'raw-data\' in rollup-plugin-visualizer to get JSON, or run webpack with --json.');
  let skipped = 0;
  let j;
  try {
    j = JSON.parse(t);
  } catch (e) {
    const at = t.search(/^\{/m);
    if (at <= 0) throw new Error(`it is not valid JSON (${e.message}).`);
    try {
      j = JSON.parse(t.slice(at));
      skipped = at;
    } catch {
      throw new Error(`it is not valid JSON (${e.message}).`);
    }
  }
  return { data: j, skipped };
}

export function modelOf(input) {
  const { data, skipped } = typeof input === 'string' ? readBundle(input) : { data: input, skipped: 0 };
  const format = detect(data);
  return { m: format === 'webpack' ? fromWebpack(data) : format === 'esbuild' ? fromEsbuild(data) : fromVisualizer(data), format, skipped };
}

export function explainBundle(input) {
  const { m, format, skipped } = modelOf(input);
  const modules = [...m.modules.values()];
  const kept = modules.filter((x) => !x.removed && x.chunks.size);
  for (const x of kept) for (const c of x.chunks) m.chunks.get(c) && m.chunks.get(c).modules++;
  const chunks = [...m.chunks.values()].filter((c) => c.bytes > 0 || c.modules > 0).sort((a, b) => b.bytes - a.bytes);

  const packages = new Map();
  for (const x of kept) {
    if (!x.pkg) continue;
    const p = packages.get(x.pkg.root) || packages.set(x.pkg.root, { name: x.pkg.name, version: x.pkg.version, root: x.pkg.root, bytes: 0, gzip: null, files: 0, importers: new Set(), chunks: new Set(), unusedFiles: 0, unusedBytes: 0, provided: null, used: null }).get(x.pkg.root);
    p.bytes += x.bytes;
    if (x.gzip != null) p.gzip = (p.gzip || 0) + x.gzip;
    p.files++;
    for (const c of x.chunks) p.chunks.add(c);
    if (Array.isArray(x.used) && !x.used.length && x.provided?.length) {
      p.unusedFiles++;
      p.unusedBytes += x.bytes;
    }
    if (x.provided && x.used && x.provided.length > (p.provided?.length || 0)) {
      p.provided = x.provided;
      p.used = x.used;
    }
  }
  for (const x of modules) {
    const p = x.pkg && packages.get(x.pkg.root);
    if (p) for (const by of x.importers) if (!by.startsWith(`${x.pkg.root}/`)) p.importers.add(by);
  }
  const pkgs = [...packages.values()].sort((a, b) => b.bytes - a.bytes);
  const pkgOut = (p) => ({ name: p.name, version: p.version, root: p.root, bytes: p.bytes, gzip: p.gzip, files: p.files, importers: [...p.importers].sort().map(shortPath), chunks: [...p.chunks] });

  const findings = [];
  const big = overBudget(chunks, DEFAULT_KB);
  if (big.length) findings.push({ id: 'big-chunk', items: big });
  const vendor = chunks.filter((c) => c.vendor && c.initial && c.bytes > DEFAULT_KB * 1024);
  if (vendor.length) findings.push({ id: 'vendor-chunk', items: vendor.map(chunkOut) });
  const byName = new Map();
  for (const p of pkgs) (byName.get(p.name) || byName.set(p.name, []).get(p.name)).push(p);
  const dupes = [...byName.values()].filter((list) => list.length > 1).map((list) => ({ name: list[0].name, bytes: list.reduce((n, p) => n + p.bytes, 0), copies: list.map(pkgOut) })).sort((a, b) => b.bytes - a.bytes);
  if (dupes.length) findings.push({ id: 'duplicate', items: dupes });
  const pulled = pkgs.filter((p) => p.files >= 5 && p.importers.size >= 1 && p.importers.size <= 2).map(pkgOut);
  if (pulled.length) findings.push({ id: 'one-import', items: pulled });
  const sideEffects = pkgs.filter((p) => p.unusedFiles > 0).map((p) => ({ ...pkgOut(p), unusedFiles: p.unusedFiles, unusedBytes: p.unusedBytes, used: p.used, provided: p.provided }));
  if (sideEffects.length) findings.push({ id: 'side-effects', items: sideEffects });

  const removed = new Map();
  for (const x of modules.filter((y) => y.removed)) {
    const key = x.pkg ? x.pkg.root : '(your code)';
    const r = removed.get(key) || removed.set(key, { name: x.pkg ? x.pkg.name : null, version: x.pkg?.version ?? null, files: 0, bytes: 0, sized: false, examples: [] }).get(key);
    r.files++;
    if (x.inputBytes != null) {
      r.bytes += x.inputBytes;
      r.sized = true;
    }
    if (r.examples.length < 5) r.examples.push(short(x));
  }

  return {
    format,
    tool: m.tool,
    sizes: SIZES[format],
    notes: m.notes,
    skipped,
    chunkCount: chunks.length,
    moduleCount: kept.length,
    removedCount: modules.length - kept.length,
    totalBytes: chunks.reduce((n, c) => n + c.bytes, 0),
    chunks: chunks.map(chunkOut),
    largest: [...kept].sort((a, b) => b.bytes - a.bytes).slice(0, 50).map((x) => ({ path: x.path, short: short(x), bytes: x.bytes, gzip: x.gzip, package: x.pkg ? x.pkg.name : null, version: x.pkg?.version ?? null, chunks: [...x.chunks] })),
    packages: pkgs.slice(0, 30).map(pkgOut),
    packageCount: pkgs.length,
    removed: [...removed.values()].sort((a, b) => b.files - a.files),
    findings: findings.sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id)),
  };
}

const shortPath = (path) => {
  const k = packageOf(path);
  return k ? `${k.name}${k.version ? `@${k.version}` : ''}${path.slice(k.root.length)}` : path;
};
const short = (x) => (x.pkg ? `${x.pkg.name}${x.path.slice(x.pkg.root.length)}` : x.path);
const chunkOut = (c) => ({ name: c.name, files: c.files, bytes: c.bytes, gzip: c.gzip, initial: c.initial, entry: c.entry, vendor: c.vendor, modules: c.modules });

export function overBudget(chunks, kb) {
  return chunks.filter((c) => c.bytes > kb * 1024).map(chunkOut);
}

const nf = new Intl.NumberFormat('en-GB');
const plural = (n, one, many) => `${nf.format(n)} ${n === 1 ? one : many}`;

export const TEXT = {
  'big-chunk': (f, kb) => ({
    title: `${plural(f.items.length, 'chunk', 'chunks')} over ${nf.format(kb)} KB`,
    why: `Each one is downloaded, parsed and compiled before its code can run. ${f.items.filter((c) => c.initial).length ? `${plural(f.items.filter((c) => c.initial).length, 'loads', 'load')} on first page load.` : 'They load only when your code asks for them, so they slow the screen that needs them.'}`,
    fix: 'Split it where the import graph allows, load rarely used parts with import(), and put the limit in CI so the next increase fails the build.',
  }),
  'vendor-chunk': (f) => ({
    title: 'A catch-all vendor chunk on first page load',
    why: 'Every page downloads all of it, and any dependency update changes its hash, so returning visitors download the whole chunk again.',
    fix: 'Remove the catch-all rule and let the bundler split by the import graph. Group by hand only what every route needs and rarely changes, such as React.',
  }),
  duplicate: (f) => ({
    title: `${plural(f.items.length, 'package ships', 'packages ship')} more than once`,
    why: 'Each copy ships its own code, usually because two dependencies ask for different versions. A library that keeps state, such as a store or a context, also gets two separate copies of that state.',
    fix: 'Run npm ls with the package name, or pnpm why, to see who asks for which. Then align the versions, or force one with overrides (npm), resolutions (Yarn) or pnpm.overrides if the versions are compatible.',
  }),
  'one-import': (f) => ({
    title: 'One or two imports bring in a whole library',
    why: 'Importing from a package\'s main entry can pull in every file it re-exports, unless the bundler knows the rest has no side effects.',
    fix: 'Import from a narrower entry, such as one function or one locale file, and check whether the package declares "sideEffects": false.',
  }),
  'side-effects': (f) => ({
    title: 'Files kept although nothing from them is used',
    why: 'webpack reports which exports your code uses. These files ship with none of theirs used. With no "sideEffects" field, a bundler must assume that importing a file does something, so it keeps every file the package entry imports.',
    fix: 'In your own packages, add "sideEffects": false to package.json, or list only the files that do have side effects. For other packages, import the files you use directly.',
  }),
};
