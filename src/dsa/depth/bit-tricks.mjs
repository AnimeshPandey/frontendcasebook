// See heaps.mjs for what this file is.
const start = 'let held = 0;';
const fold = 'held ^= id;';

export default {
  mistakes: [
    { edits: [[start, 'let held = ids[0];']], args: [[5, 3, 5]] },
    { edits: [[fold, 'held |= id;']], args: [[5, 3, 5]] },
    { edits: [[fold, 'held &= id;']], args: [[5, 3, 5]] },
    { edits: [[fold, 'held += id;']], args: [[5, 3, 5]] },
    { edits: [[fold, 'held ^= id;\n    return held;']], args: [[5, 3, 5]] },
  ],
  variants: [
    { edits: [[start, 'let held = 0n;'], [fold, 'held ^= BigInt(id);'], ['return held;', 'return Number(held);']], args: [[4294967301, 7, 7]] },
    { edits: [[start, 'let held = ids.length;'], ['for (const id of ids) {', 'for (const [i, id] of ids.entries()) {'], [fold, 'held ^= i ^ id;']], args: [[3, 0, 4, 1]] },
  ],
  // A day of n + 1 scans, with the unpaired pallet scanned last. Every read of the list is counted.
  cost: {
    sizes: [1_000, 2_000, 4_000],
    args: (n, value, random, tick) => {
      const half = Array.from({ length: n / 2 }, (_, i) => i + 1);
      return [new Proxy([...half, ...[...half].reverse(), n / 2 + 1], {
        get(target, key) {
          if (typeof key === 'string' && /^\d+$/.test(key)) tick();
          return target[key];
        },
      })];
    },
  },
};
