export default [
  {
    id: 'lines',
    name: "Your nine lines match what the code logs",
    async run(t) {
      const seen = [];
      const log = (line) => seen.push(line);
      function snippet() {
      const user = {
        name: 'Ada',
        plain() { return this?.name; },
        arrow: () => typeof this,
        mapped() { return [1].map(() => this.name)[0]; },
      };
      const loose = user.plain;
      log(user.plain());
      log(String(loose()));
      log(user.arrow());
      log(user.mapped());
      log(user.plain.call({ name: 'Bo' }));
      const bound = user.plain.bind({ name: 'Cy' });
      log(bound.call({ name: 'Di' }));
      class Panel {
        name = 'panel';
        who = () => this.name;
      }
      const { who } = new Panel();
      log(who());
      log((user.plain)());
      log(String((0, user.plain)()));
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
