// One lesson as data. tests/unit/dsa-lessons.mjs runs every piece of code and checks every answer here.

// A balanced search tree from a sorted list, stored in an array: the children of place i are at 2i+1 and 2i+2.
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
const odd = (count) => Array.from({ length: count }, (_, i) => 2 * i + 1);

export default {
  slug: "search-tree",
  fn: "between",
  title: "Search tree: everything in a range, without visiting everything",
  summary: "Every value on the left is smaller and on the right larger, so whole branches can be skipped.",

  workBug: {
    story: "An admin page listed the orders in a price range. The orders were held in a search tree by price. The code walked every node, making a new copy of the list of prices at each one, then filtered and sorted. A range holding three orders took longer than the page could wait.",
    code: [
      "function between(tree, low, high) {",
      "  const walk = (i, seen) => (i >= tree.length || tree[i] === null",
      "    ? seen",
      "    : walk(2 * i + 2, walk(2 * i + 1, [...seen, tree[i]])));",
      "  return walk(0, []).filter((value) => value >= low && value <= high).sort((a, b) => a - b);",
      "}",
    ].join('\n'),
    why: "It reads every node, copies the list at each one and then sorts, and the tree already held the values in order.",
  },

  predict: {
    question: "This version stops at any value out of range. The tree [7,3,9,1,5] has 7 on top, and the range is 8 to 10. What does it return?",
    code: [
      "function between(tree, low, high, i = 0) {",
      "  if (i >= tree.length || tree[i] < low || tree[i] > high) return [];",
      "  return [...between(tree, low, high, 2 * i + 1), tree[i], ...between(tree, low, high, 2 * i + 2)];",
      "}",
    ].join('\n'),
    args: [[7, 3, 9, 1, 5], 8, 10],
    options: ["[9]", "[]", "[7,9]"],
    answer: "[]",
    hint: "The value on top is 7. What happens to its right side?",
    because: "It treats a node out of range as the end of the branch, but its children can be in range. Too small means skip the left side and still go right.",
  },

  trace: {
    legend: "The node visited is {}",
    columns: ["Node", "Goes left?", "Goes right?"],
    asks: ["Goes left? Yes or no", "Goes right? Yes or no"],
    words: ["the left side", "the right side"],
    done: "That is the whole walk for the range 4 to 10. The node 1 was never visited, and neither was 13.",
    rows: [["7", "yes", "yes"], ["3", "no", "yes"], ["5", "yes", "yes"], ["11", "yes", "no"], ["9", "yes", "yes"]],
    run: () => {
      const tree = balanced([1, 3, 5, 7, 9, 11, 13]);
      const rows = [];
      const visit = (i) => {
        if (i >= tree.length) return;
        const left = tree[i] > 4;
        const right = tree[i] < 10;
        rows.push([String(tree[i]), left ? "yes" : "no", right ? "yes" : "no"]);
        if (left) visit(2 * i + 1);
        if (right) visit(2 * i + 2);
      };
      visit(0);
      return rows;
    },
  },

  example: {
    steps: [
      { goal: "Walk the tree from the top, gathering in order", code: "function between(tree, low, high) {\n  const out = [];\n  const visit = (i) => {\n    if (i >= tree.length || tree[i] === null) return;" },
      { goal: "Go left only if something there can be in range", code: "    if (tree[i] > low) visit(2 * i + 1);" },
      { goal: "Take this value if it is in range", code: "    if (tree[i] >= low && tree[i] <= high) out.push(tree[i]);" },
      { goal: "Go right only if something there can be in range", code: "    if (tree[i] < high) visit(2 * i + 2);\n  };\n  visit(0);\n  return out;\n}" },
    ],
    cost: "It walks down to the two ends of the range and visits what lies between, so the work is at most about twice the height of the tree plus the number of values returned.",
  },

  parsons: {
    // Each wrong line, and the right one it could be mistaken for.
    distractors: [
      { wrong: "    if (tree[i] < low) visit(2 * i + 1);", instead: "    if (tree[i] > low) visit(2 * i + 1);" },
      { wrong: "    if (tree[i] > low && tree[i] < high) out.push(tree[i]);", instead: "    if (tree[i] >= low && tree[i] <= high) out.push(tree[i]);" },
    ],
  },

  write: {
    starter: "function between(tree, low, high) {\n  // The tree is an array: the children of place i are at 2i+1 and 2i+2,\n  // and a place with no node holds null or lies past the end.\n  // Return the values from low to high, both included, in rising order.\n  return [];\n}\n",
    tests: [
      { name: "a range in the middle", call: 'between', args: [balanced(odd(7)), 4, 10], expected: [5, 7, 9] },
      { name: "both ends count", call: 'between', args: [balanced(odd(7)), 3, 7], expected: [3, 5, 7] },
      { name: "nothing in range", call: 'between', args: [balanced(odd(7)), 14, 20], expected: [] },
      { name: "an empty tree", call: 'between', args: [[], 1, 2], expected: [] },
      { name: "a tree with gaps", call: 'between', args: [[5, 3, 8, null, 4], 4, 8], expected: [4, 5, 8] },
      { name: "the whole tree", call: 'between', args: [balanced(odd(5)), -100, 100], expected: [1, 3, 5, 7, 9] },
      { name: "one value", call: 'between', args: [balanced(odd(7)), 11, 11], expected: [11] },
      { name: "a narrow range in 100,000 values", call: 'between', args: [balanced(odd(100_000)), 1001, 1005], expected: [1001, 1003, 1005] },
    ],
  },

  twist: {
    fn: "isSearchTree",
    prompt: "Write isSearchTree(tree): true when every value on the left of a node is smaller than it and every value on the right is larger. The tree is the same array, with null where there is no node.",
    starter: "function isSearchTree(tree) {\n  // True when the whole tree keeps the rule, not only each node and its children.\n  return false;\n}\n",
    driver: '',
    solution: [
      "function isSearchTree(tree, i = 0, low = null, high = null) {",
      "  if (i >= tree.length || tree[i] === null) return true;",
      "  if ((low !== null && tree[i] <= low) || (high !== null && tree[i] >= high)) return false;",
      "  return isSearchTree(tree, 2 * i + 1, low, tree[i]) && isSearchTree(tree, 2 * i + 2, tree[i], high);",
      "}",
    ].join('\n'),
    tests: [
      { name: "a good tree", call: 'isSearchTree', args: [balanced(odd(7))], expected: true },
      { name: "an empty tree", call: 'isSearchTree', args: [[]], expected: true },
      { name: "a child on the wrong side", call: 'isSearchTree', args: [[5, 8]], expected: false },
      { name: "a grandchild out of bounds", call: 'isSearchTree', args: [[5, 3, 8, null, 6]], expected: false },
      { name: "a repeated value", call: 'isSearchTree', args: [[5, 5]], expected: false },
    ],
  },

  uses: "The same skipping answers the next value above a number, the smallest few, and a lookup by date range. Database indexes are trees built on the same idea.",
};
