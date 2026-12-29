// See heaps.mjs for what this file is.
const open = ['...', '...', '...'];
const winding = ['.#...', '.#.#.', '...#.'];
const moves = '[[1, 0], [0, 1], [-1, 0], [0, -1]]';
const goal = '    if (cell === height * width - 1) return steps.get(cell);\n';

export default {
  mistakes: [
    { edits: [["  if (grid[0][0] === '#') return -1;\n", '']], args: [['#.', '..']] },
    { edits: [['const next = r * width + c;', 'const next = r * height + c;']], args: [['....', '....']] },
    { edits: [["grid[r]?.[c] !== '.'", "grid[r]?.[c] === '#'"]], args: [['.#', '#.']] },
    { edits: [['steps.get(cell) + 1', 'head + 1']], args: [open] },
  ],
  variants: [
    { edits: [[moves, '[[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]']], args: [open] },
    { edits: [[goal, ''], ['return -1;\n}', 'return [...steps.values()].reduce((most, moves) => Math.max(most, moves));\n}']], args: [['...', '##.', '...']] },
    { edits: [["if (grid[0][0] === '#') return -1;", "if (grid[0][0] === '#') return 0;"], [goal, ''], ['return -1;\n}', 'return steps.size;\n}']], args: [['.#.', '##.', '...']] },
  ],
  // An open square floor. Each count is one lookup or write in the map or set of cells already seen.
  cost: {
    sizes: [3, 4, 5],
    args: (n) => [Array.from({ length: n }, () => '.'.repeat(n))],
    around: (run, tick) => {
      const map = { get: Map.prototype.get, set: Map.prototype.set, has: Map.prototype.has };
      const set = { has: Set.prototype.has, add: Set.prototype.add, delete: Set.prototype.delete };
      for (const [name, real] of Object.entries(map)) Map.prototype[name] = function (...args) { tick(); return real.apply(this, args); };
      for (const [name, real] of Object.entries(set)) Set.prototype[name] = function (...args) { tick(); return real.apply(this, args); };
      try { run(); } finally { Object.assign(Map.prototype, map); Object.assign(Set.prototype, set); }
    },
  },
};
