// See heaps.mjs for what this file is.
const start = 'const todo = [...replies[0]].reverse();';
const take = 'const id = todo.pop();';
const push = 'for (let i = kids.length - 1; i >= 0; i -= 1) todo.push(kids[i]);';

export default {
  mistakes: [
    { edits: [[start, 'const todo = [...replies[0]];']], args: [[0, 0, 1, 2]] },
    { edits: [[push, 'for (const kid of kids) todo.push(kid);']], args: [[0, 1, 1]] },
    { edits: [[take, 'const id = todo.shift();']], args: [[0, 1, 1, 2]] },
    { edits: [[start, 'const todo = [1];']], args: [[0, 0]] },
    { edits: [['Array.from({ length: parents.length + 1 }, () => [])', 'Array(parents.length + 1).fill([])']], args: [[0]] },
  ],
  variants: [
    { edits: [['const order = [];', 'const order = [];\n  const depth = [0];'], ['order.push(id);', 'depth[id] = depth[parents[id - 1]] + 1;\n    order.push([id, depth[id]]);']], args: [[0, 1, 1, 2]] },
    { edits: [[start, 'const todo = [...replies[0]];'], [take, 'const id = todo.shift();'], [push, 'for (const kid of kids) todo.push(kid);']], args: [[0, 1, 1, 2]] },
    { edits: [[start, 'const todo = [2];']], args: [[0, 1, 1, 2]] },
  ],
  // A thread where each comment answers an earlier one at random. Every read of the list is counted.
  cost: {
    sizes: [1_000, 2_000, 4_000],
    args: (n, value, random, tick) => {
      const counting = (list) => new Proxy(list, {
        get(target, key) {
          if (typeof key === 'string' && /^\d+$/.test(key)) tick();
          return target[key];
        },
      });
      return [counting(Array.from({ length: n }, (_, i) => Math.floor(random() * (i + 1))))];
    },
  },
};
