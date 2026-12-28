export default [
  {
    id: 'lines',
    name: "Your ten letters match what the code logs",
    async run(t) {
      const seen = [];
      const log = (line) => seen.push(line);
      function snippet() {
      log('a');
      setTimeout(() => log('b'), 0);
      Promise.resolve().then(() => log('c')).then(() => log('d'));
      queueMicrotask(() => log('e'));
      (async () => { log('f'); await null; log('g'); })();
      new Promise((resolve) => { log('h'); resolve(); }).then(() => log('i'));
      log('j');
      }
      snippet();
      await t.tick(0);
      await t.tick(10);
      const mine = window.answer.output;
      let at = 0;
      while (at < seen.length && mine[at] === seen[at]) at++;
      t.ok(at === seen.length && mine.length === seen.length, 'your lines', { expected: `${seen.length} lines, all matching`, actual: `${mine.length} lines, the first ${at} matching` });
    },
  },
];
