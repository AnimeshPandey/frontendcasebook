// See heaps.mjs for what this file is.
const fall = 'while (matched > 0 && char !== pattern[matched]) matched = border[matched - 1];';
const push = 'found.push(i - matched + 1);';

export default {
  mistakes: [
    { edits: [[fall, 'while (matched > 0 && char !== pattern[matched]) matched = 0;']], args: ['aaa', 'aa'] },
    { edits: [[fall, 'if (matched > 0 && char !== pattern[matched]) matched = border[matched - 1];']], args: ['abaaba', 'aba'] },
    { edits: [['let i = 1, length = 0', 'let i = 0, length = 0']], args: ['abb', 'ab'] },
    { edits: [[push, 'found.push(i - matched);']], args: ['aa', 'aa'] },
  ],
  variants: [
    { edits: [['\n  return found;', '\n  return found.length;']], args: ['aaaa', 'aa'] },
    { edits: [[push, 'return i - matched + 1;'], ['\n  return found;', '\n  return -1;']], args: ['hello', 'l'] },
    { edits: [[push, '{ found.push(i - matched + 1); matched = 0; }']], args: ['aaaa', 'aa'] },
  ],
  // A text of one letter, and a pattern a tenth as long that fails on its last character.
  // Arrays of characters stand in for the strings, so that each read can be counted.
  cost: {
    sizes: [1_000, 2_000, 4_000],
    args: (n, value, random, tick) => {
      const counting = (list) => new Proxy(list, {
        get(target, key) {
          if (typeof key === 'string' && /^\d+$/.test(key)) tick();
          return target[key];
        },
      });
      return [counting(Array(n).fill('a')), counting([...Array(n / 10).fill('a'), 'b'])];
    },
  },
};
