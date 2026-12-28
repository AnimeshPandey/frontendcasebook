export default [
  {
    id: 'small',
    name: "Agrees with counting for every number up to 2000",
    async run(t) {
      const { nextPalindrome } = window.answer;
      const is = (x) => String(x) === [...String(x)].reverse().join('');
      let wrong = -1;
      for (let n = 0; n <= 2000 && wrong < 0; n++) {
        let want = n + 1;
        while (!is(want)) want++;
        if (nextPalindrome(n) !== want) wrong = n;
      }
      t.equal(wrong, -1, 'the first wrong input');
    },
  },
  {
    id: 'large',
    name: "Jumps straight to large answers",
    async run(t) {
      const { nextPalindrome } = window.answer;
      t.equal([nextPalindrome(99999999999), nextPalindrome(12345678901234), nextPalindrome(10 ** 14)], [100000000001, 12345688654321, 100000000000001], 'the answers');
    },
  },
];
