// See heaps.mjs for what this file is.
export default {
  mistakes: [
    { edits: [["text[open.pop()] !== '([{'[kind]", 'open.pop() === undefined']], args: ['([)]'] },
    { edits: [['return open[0] ?? -1;', 'return -1;']], args: ['(('] },
    { edits: [['return open[0] ?? -1;', 'return open.at(-1) ?? -1;']], args: ['(('] },
    { edits: [['open.push(at)', 'open.unshift(at)']], args: ['([])'] },
  ],
  variants: [
    { edits: [['const open = [];', 'const open = [];\n  let deepest = 0;'], ['open.push(at);', 'deepest = Math.max(deepest, open.push(at));'], ['return open[0] ?? -1;', 'return deepest;']], args: ['(a[b]{c})'] },
    { edits: [["'([{'.includes(char)", "'([{<'.includes(char)"], ["')]}'.indexOf(char)", "')]}>'.indexOf(char)"], ["'([{'[kind]", "'([{<'[kind]"]], args: ['(<)>'] },
  ],
  // Brackets nested as deep as they go: each size is that many openings, then the closings.
  cost: {
    sizes: [1_000, 2_000, 4_000],
    args: (n) => ['('.repeat(n / 2) + ')'.repeat(n / 2)],
    // Both versions call indexOf once for each bracket they look at.
    around: (run, tick) => {
      const real = String.prototype.indexOf;
      String.prototype.indexOf = function (...args) { tick(); return real.apply(this, args); };
      try { run(); } finally { String.prototype.indexOf = real; }
    },
  },
};
