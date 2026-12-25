import { isAbsolute, relative } from 'node:path';

const esc = (s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&');

export function matcher(patterns = []) {
  const res = patterns.map((p) => {
    const glob = esc(p).replace(/\*\*/g, '\u0000').replace(/\*/g, '[^/]*').replace(/\u0000/g, '.*');
    const pkg = !p.includes('/') || (p.startsWith('@') && p.split('/').length === 2);
    return [p, new RegExp(pkg ? `(^|/)node_modules/${glob}(/|$)` : `(^|/)${glob.replace(/^\.\*\//, '(.*/)?')}$`)];
  });
  return (path) => res.find(([, re]) => re.test(path.replace(/\\/g, '/').replace(/^\0/, '')))?.[0] ?? null;
}

export function chainOf(start, importersOf, max = 25) {
  const prev = new Map([[start, null]]);
  const queue = [start];
  while (queue.length) {
    const id = queue.shift();
    const by = importersOf(id) ?? [];
    if (!by.length || prev.size > 5000) {
      const out = [];
      for (let x = id; x != null && out.length < max; x = prev.get(x)) out.push(x);
      return out;
    }
    for (const b of by) {
      if (prev.has(b)) continue;
      prev.set(b, id);
      queue.push(b);
    }
  }
  return [start];
}

export function short(id) {
  const s = id.replace(/\\/g, '/').replace(/^\0/, '');
  const nm = s.lastIndexOf('/node_modules/');
  if (nm >= 0 || s.startsWith('node_modules/')) return s.slice(nm >= 0 ? nm + 14 : 13);
  return isAbsolute(s) ? relative(process.cwd(), s) : s.replace(/^\.\//, '');
}

export const FORBID_TEXT = (pattern, n) => ({
  title: `${pattern} is in the build (${n} ${n === 1 ? 'module' : 'modules'})`,
  why: 'A module you marked as never-in-production reached the output, so every visitor downloads and runs it.',
  fix: 'Import it behind a check the bundler removes, such as if (import.meta.env.DEV) with a dynamic import(), or remove the import the chain below starts from.',
});

export const EAGER_TEXT = (kb, limit, gz) => ({
  title: `First page load ships ${kb} KB of JavaScript${gz ? ' gzipped' : ''}, over the ${limit} KB budget`,
  why: 'Every byte in the entry chunk and the chunks it imports statically is downloaded, parsed and compiled before the page can respond.',
  fix: 'Move what the first screen does not need behind import(), and check the largest modules in those chunks.',
});
