// See heaps.mjs for what this file is.
const task = (id, ...needs) => ({ id, needs });
const tasks = [task(1), task(2), task(3, 1, 2), task(4, 3), task(5, 1)];
const chain = [task(1), task(2, 1), task(3, 2)];
const loop = [task(1), task(2, 3), task(3, 2)];
const lost = 'if (stage.size < tasks.length) return null;';

export default {
  mistakes: [
    { edits: [['if (waiting.get(other) === 0) next.push(other);', 'next.push(other);']], args: [[task(1), task(2, 1, 3), task(3, 2)]] },
    { edits: [[`${lost}\n`, '']], args: [loop] },
    { edits: [['unlocks.get(need).push(task.id)', 'unlocks.get(task.id).push(need)']], args: [chain] },
    { edits: [['stage.set(id, round);', 'stage.set(id, stage.size);']], args: [tasks] },
  ],
  variants: [
    { edits: [['return out;\n}', 'return out.flat();\n}']], args: [tasks] },
    { edits: [['return out;\n}', 'return out.length;\n}']], args: [tasks] },
    { edits: [[`${lost}\n`, ''], ['return out;\n}', 'return tasks.filter((task) => !stage.has(task.id)).map((task) => task.id);\n}']], args: [loop] },
  ],
  // A chain, where each task waits for the one before. The map version is counted by its lookups and writes,
  // and the version with lists by the items it searches past.
  cost: {
    sizes: [100, 200, 400],
    args: (n) => [Array.from({ length: n }, (_, i) => ({ id: i + 1, needs: i ? [i] : [] }))],
    around: (run, tick) => {
      const { get, set } = Map.prototype;
      const { includes, indexOf } = Array.prototype;
      Map.prototype.get = function (key) { tick(); return get.call(this, key); };
      Map.prototype.set = function (key, to) { tick(); return set.call(this, key, to); };
      Array.prototype.includes = function (item) { const at = indexOf.call(this, item); tick(at < 0 ? this.length : at + 1); return at >= 0; };
      try { run(); } finally { Object.assign(Map.prototype, { get, set }); Array.prototype.includes = includes; }
    },
  },
};
