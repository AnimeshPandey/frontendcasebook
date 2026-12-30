const button = () => document.querySelector('button');
const row = (id) => document.querySelector(`li[data-id="${id}"]`).textContent;
const tries = (t, id) => t.requests('/reports/' + id).length;
const go = async (t) => {
  await t.click(button());
  await t.tick(30_000);
};
const NAMES = { 1: 'Sales', 2: 'Refunds', 3: 'Usage', 4: 'Churn', 6: 'Signups', 7: 'Errors', 8: 'Latency' };

export default [
  {
    id: 'limit', stage: 1,
    async run(t) {
      await go(t);
      t.equal(window.__server.most, 3, 'most requests waiting at once');
    },
  },
  {
    id: 'refill', stage: 1,
    async run(t) {
      await t.click(button());
      await t.tick(8000);
      // One request is still on its way. The others must not be waiting behind it.
      const filled = Object.entries(NAMES).filter(([id, name]) => row(id).includes(name)).length;
      t.ok(filled >= 6, 'six reports are in while the slow one is still on its way', { actual: `${filled} in` });
      t.ok(window.__server.most <= 3, 'at most three at once', { actual: window.__server.most });
    },
  },
  {
    id: 'retry', stage: 1,
    async run(t) {
      await go(t);
      t.ok(row(3).includes('Usage'), 'the third report', { actual: row(3) });
      t.equal(tries(t, 3), 2, 'requests for report 3');
    },
  },
  {
    id: 'gives-up', stage: 1,
    async run(t) {
      await go(t);
      t.equal(tries(t, 5), 3, 'requests for report 5');
      t.ok(/fail|error|could not|couldn|unavailable|gave up|giving up|not available/i.test(row(5)), 'its row says it failed', { actual: row(5) });
    },
  },
  {
    id: 'in-order', stage: 1,
    async run(t) {
      await go(t);
      for (const [id, name] of Object.entries(NAMES)) t.ok(row(id).includes(name), `row ${id} holds ${name}`, { actual: row(id) });
    },
  },
  {
    id: 'once', stage: 1,
    async run(t) {
      await t.click(button());
      await t.tick(50);
      await go(t);
      t.equal(tries(t, 1), 1, 'requests for report 1');
      t.equal(tries(t, 8), 1, 'requests for report 8');
    },
  },
];
