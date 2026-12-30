// See heaps.mjs for what this file is.
const set = 'for (const at of positions(url)) bits[at] = 1;';
const answer = 'return asked.map((url) => positions(url).every((at) => bits[at] === 1));';

export default {
  mistakes: [
    { edits: [[set, 'bits[positions(url)[0]] = 1;']], args: [['/a'], ['/a'], 1000, 3] },
    { edits: [[set, 'for (const at of positions(url)) bits[at] ^= 1;']], args: [['/a', '/b', '/c'], ['/a'], 8, 3] },
    { edits: [['.every(', '.some(']], args: [['/a', '/b'], ['/c'], 8, 3] },
    { edits: [['2166136261 ^ seed', '2166136261']], args: [['/a', '/b'], ['/e'], 16, 3] },
  ],
  variants: [
    { edits: [[answer, 'return asked.filter((url) => !positions(url).every((at) => bits[at] === 1));']], args: [['/a'], ['/a', '/b'], 1000, 3] },
    { edits: [[answer, 'return bits.reduce((all, bit) => all + bit, 0);']], args: [['/a', '/b'], [], 1000, 3] },
  ],
  // As many addresses asked as added, ten bits and seven hashes for each. The filter is counted by its hash
  // multiplications, and the list by the addresses it compares.
  cost: {
    sizes: [1_000, 2_000, 4_000],
    args: (n) => [Array.from({ length: n }, (_, i) => `/a/${i}`), Array.from({ length: n }, (_, i) => `/b/${i}`), n * 10, 7],
    around: (run, tick) => {
      const { imul } = Math;
      const { includes, indexOf } = Array.prototype;
      Math.imul = (a, b) => { tick(); return imul(a, b); };
      Array.prototype.includes = function (item) { const at = indexOf.call(this, item); tick(at < 0 ? this.length : at + 1); return at >= 0; };
      try { run(); } finally { Math.imul = imul; Array.prototype.includes = includes; }
    },
  },
};
