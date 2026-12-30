const bar = () => document.querySelector('progress');
const said = () => document.querySelector('[role="status"]').textContent;
// Small steps, so that a test can act just after something happens.
const until = async (t, ready, most = 60_000) => {
  for (let waited = 0; waited < most && !ready(); waited += 100) await t.tick(100);
};

export default [
  {
    id: 'shows-progress', stage: 1,
    async run(t) {
      await until(t, () => bar().value >= 1);
      t.equal(bar().value, 1, 'the value of the bar after the first reply');
      t.ok(/1\s*(out of|of|\/)\s*5/.test(said()), 'a message that says 1 of 5', { actual: said() });
    },
  },
  {
    id: 'one-at-a-time', stage: 1,
    async run(t) {
      await until(t, () => bar().value === 5);
      t.equal(window.__server.most, 1, 'most requests waiting at once');
      t.equal(bar().value, 5, 'the value of the bar at the end');
    },
  },
  {
    id: 'stops', stage: 1,
    async run(t) {
      await until(t, () => bar().value === 5);
      t.equal(bar().value, 5, 'the value of the bar');
      await t.tick(100);
      const before = t.requests('/jobs/7').length;
      await t.tick(15_000);
      t.equal(t.requests('/jobs/7').length, before, 'requests after the job finished');
    },
  },
  {
    id: 'backs-off', stage: 1,
    async run(t) {
      await until(t, () => window.__server.failedAt !== null);
      await t.tick(10);
      const kept = bar().value;
      const count = window.__server.asked.length;
      await until(t, () => window.__server.asked.length > count);
      const gap = window.__server.asked[count] - window.__server.failedAt;
      t.ok(gap >= 2000, 'at least 2000 ms between the failure and the next request', { actual: `${Math.round(gap)} ms` });
      t.equal(kept, window.__server.done, 'the value of the bar at the failure');
    },
  },
  {
    id: 'quiet-hidden', stage: 1,
    async run(t) {
      await until(t, () => bar().value >= 1);
      await t.hide();
      const before = t.requests('/jobs/7').length;
      await t.tick(10_000);
      t.equal(t.requests('/jobs/7').length, before, 'requests while hidden');
      await t.show();
      await t.tick(100);
      t.equal(t.requests('/jobs/7').length, before + 1, 'requests just after it is shown');
      // That request is a slow one. Looking away and back must not start a second beside it.
      await t.hide();
      await t.show();
      await t.tick(20_000);
      t.equal(window.__server.most, 1, 'most requests waiting at once');
    },
  },
];
