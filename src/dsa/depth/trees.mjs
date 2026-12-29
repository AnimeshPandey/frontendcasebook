// See heaps.mjs for what this file is.
const c = (id, parent) => ({ id, parent });
const two = [c(1, 0), c(2, 0)];
const branch = [c(1, 0), c(2, 0), c(3, 1)];
const roots = '(replies.get(0) ?? []).toReversed()';
const push = 'for (let i = below.length - 1; i >= 0; i -= 1) stack.push(below[i]);';

export default {
  mistakes: [
    { edits: [[roots, '[...(replies.get(0) ?? [])]']], args: [two] },
    { edits: [[push, 'stack.push(...below);']], args: [[c(1, 0), c(2, 1), c(3, 1)]] },
    { edits: [['const id = stack.pop();', 'const id = stack.shift();']], args: [branch] },
    { edits: [['replies.get(parent).push(id);', 'replies.set(parent, [id]);']], args: [two] },
  ],
  variants: [
    { edits: [[roots, '[...(replies.get(0) ?? [])]'], ['const id = stack.pop();', 'const id = stack.shift();'], [push, 'stack.push(...below);']], args: [branch] },
    { edits: [['replies.get(0)', 'replies.get(1)'], ['return out;', 'return out.length;']], args: [[c(1, 0), c(2, 1), c(3, 2), c(4, 0)]] },
  ],
  // All comments at the top level. Each count is one read of a comment's parent.
  cost: { sizes: [1_000, 2_000, 4_000], args: (n, value, random, tick) => [Array.from({ length: n }, (_, i) => ({ id: i + 1, get parent() { tick(); return 0; } }))] },
};
