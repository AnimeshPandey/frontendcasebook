export default [
  {
    id: 'state',
    name: "Keeps state and batches updates",
    async run(t) {
      const { useState, mount } = window.answer.createRuntime();
      const seen = [];
      let set;
      mount(() => { const [n, setN] = useState(0); set = setN; seen.push(n); });
      set((n) => n + 1);
      set((n) => n + 1);
      t.equal(seen, [0], 'before the microtask');
      await t.tick(0);
      t.equal(seen, [0, 2], 'one render for two updates');
      set(2);
      await t.tick(0);
      t.equal(seen, [0, 2], 'no render for the same value');
    },
  },
  {
    id: 'effects',
    name: "Runs effects after render, with cleanup first",
    async run(t) {
      const { useState, useEffect, mount } = window.answer.createRuntime();
      const log = [];
      let setA, setB;
      const unmount = mount(() => {
        const [a, sa] = useState('x');
        const [b, sb] = useState(1);
        setA = sa; setB = sb;
        useEffect(() => { log.push(`run ${a}`); return () => log.push(`clean ${a}`); }, [a]);
        useEffect(() => { log.push('once'); }, []);
        log.push(`render ${a}${b}`);
      });
      t.equal(log, ['render x1', 'run x', 'once'], 'first render');
      log.length = 0;
      setB(2);
      await t.tick(0);
      t.equal(log, ['render x2'], 'deps unchanged');
      log.length = 0;
      setA('y');
      await t.tick(0);
      t.equal(log, ['render y2', 'clean x', 'run y'], 'deps changed');
      log.length = 0;
      unmount();
      setA('z');
      await t.tick(0);
      t.equal(log, ['clean y'], 'after unmount');
    },
  },
];
