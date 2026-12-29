// See heaps.mjs for what this file is.
const servers = ['ash', 'birch', 'cedar'];
const keys = ['cart:1', 'cart:2', 'user:3', 'page:1'];
const pick = 'return ring[low % ring.length][1];';

export default {
  mistakes: [
    { edits: [['  ring.sort((a, b) => a[0] - b[0]);\n', '']], args: [servers, keys, 2] },
    { edits: [[pick, 'return ring[Math.min(low, ring.length - 1)][1];']], args: [servers, keys, 1] },
    { edits: [['else high = mid;', 'else high = mid - 1;']], args: [servers, keys, 2] },
    { edits: [['hash(`${server}#${i}`)', 'hash(server)']], args: [servers, keys, 3] },
  ],
  variants: [
    { edits: [[pick, 'return [...new Set([...ring.slice(low), ...ring].map((place) => place[1]))].slice(0, 2);']], args: [servers, ['cart:1', 'user:3'], 3] },
    { edits: [['i < copies;', "i < copies * (server === 'ash' ? 3 : 1);"]], args: [servers, keys, 1] },
  ],
  // Ten servers at 50 places each. Each count is one multiplication inside the hash.
  cost: {
    sizes: [100, 200, 400],
    args: (n) => [Array.from({ length: 10 }, (_, i) => `server-${i}`), Array.from({ length: n }, (_, i) => `key:${i}`), 50],
    around: (run, tick) => {
      const { imul } = Math;
      Math.imul = (a, b) => { tick(); return imul(a, b); };
      try { run(); } finally { Math.imul = imul; }
    },
  },
};
