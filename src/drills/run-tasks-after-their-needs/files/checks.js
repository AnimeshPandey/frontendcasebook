export default [
  {
    id: 'results',
    name: "Passes results to the tasks that need them",
    async run(t) {
      const { runAll } = window.answer;
      const out = await runAll([{ id: 'sum', needs: ['a', 'b'], run: (a, b) => a - b }, { id: 'b', needs: [], run: () => 1 }, { id: 'a', needs: [], run: async () => 10 }]);
      t.equal([out.get('a'), out.get('b'), out.get('sum')], [10, 1, 9], 'the results');
    },
  },
  {
    id: 'overlap',
    name: "Runs independent tasks at the same time",
    async run(t) {
      const { runAll } = window.answer;
      const log = [];
      const step = (id, ms, needs = []) => ({ id, needs, run: () => new Promise((done) => { log.push(`start ${id}`); setTimeout(() => { log.push(`end ${id}`); done(id); }, ms); }) });
      const all = runAll([step('slow', 100), step('fast', 10), step('after', 10, ['fast'])]);
      await t.tick(0);
      await t.tick(200);
      await all;
      t.equal(log, ['start slow', 'start fast', 'end fast', 'start after', 'end after', 'end slow'], 'what happened');
    },
  },
  {
    id: 'bad',
    name: "Refuses cycles and unknown needs before running",
    async run(t) {
      const { runAll } = window.answer;
      let ran = 0;
      const run = () => ran++;
      const outcome = (tasks) => runAll(tasks).then(() => 'resolved', () => 'rejected');
      t.equal(await outcome([{ id: 'x', needs: [], run }, { id: 'a', needs: ['b'], run }, { id: 'b', needs: ['a'], run }]), 'rejected', 'a cycle');
      t.equal(await outcome([{ id: 'a', needs: ['zz'], run }]), 'rejected', 'an unknown need');
      t.equal(ran, 0, 'tasks run');
    },
  },
];
