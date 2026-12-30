// See heaps.mjs for what this file is.
const tree = [7, 3, 11, 1, 5, 9, 13];
const left = '    if (tree[i] > low) visit(2 * i + 1);\n';
const take = '    if (tree[i] >= low && tree[i] <= high) out.push(tree[i]);\n';
const right = '    if (tree[i] < high) visit(2 * i + 2);\n';
const balanced = (sorted) => {
  const out = new Array(sorted.length);
  let next = 0;
  const fill = (i) => {
    if (i >= sorted.length) return;
    fill(2 * i + 1);
    out[i] = sorted[next++];
    fill(2 * i + 2);
  };
  fill(0);
  return out;
};

export default {
  mistakes: [
    { edits: [[left, '    if (tree[i] < low) visit(2 * i + 1);\n']], args: [tree, 2, 9] },
    { edits: [['tree[i] >= low && tree[i] <= high', 'tree[i] > low && tree[i] < high']], args: [tree, 3, 7] },
    { edits: [[`${left}${take}`, `${take}${left}`]], args: [tree, 2, 9] },
    { edits: [['tree[i] === null) return;', 'tree[i] === null || tree[i] < low || tree[i] > high) return;']], args: [tree, 8, 12] },
  ],
  variants: [
    { edits: [['return out;\n}', 'return out.length;\n}']], args: [tree, 4, 10] },
    { edits: [[`${left}${take}${right}`, `${right}${take}${left}`]], args: [tree, 4, 10] },
    { edits: [['return out;\n}', 'return out.length ? out[0] : null;\n}']], args: [tree, 6, 100] },
  ],
  // Odd numbers in a balanced tree, asking for five of them. Each count is one comparison that read a value.
  cost: {
    sizes: [1_000, 4_000, 16_000],
    args: (n, value) => [balanced(Array.from({ length: n }, (_, i) => value(2 * i + 1))), 1001, 1009],
  },
};
