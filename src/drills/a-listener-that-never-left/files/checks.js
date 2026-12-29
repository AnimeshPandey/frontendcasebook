export default [
  {
    id: 'calls',
    name: "Reports the width until stopped",
    async run(t) {
      const got = [];
      const stop = window.answer.watchWidth((w) => got.push(w));
      window.dispatchEvent(new Event('resize'));
      t.equal(got, [window.innerWidth], 'widths reported');
      stop();
      window.dispatchEvent(new Event('resize'));
      t.equal(got.length, 1, 'reports after stopping');
    },
  },
  {
    id: 'removed',
    name: "Leaves no listener behind",
    async run(t) {
      const before = t.count().listeners;
      for (let visit = 0; visit < 3; visit++) window.answer.watchWidth(() => {})();
      t.equal(t.count().listeners, before, 'listeners on the window');
    },
  },
];
