const load = (t) => t.click(t.get('button', 'Load'));
const value = (name) => document.querySelector('#' + name).textContent.trim();
const said = () => [...document.querySelectorAll('[role="status"], [role="alert"]')].map((el) => el.textContent.trim()).join('');
const refreshes = (t) => t.requests('/session/refresh').length;
const WHOLE = { orders: '128', revenue: '4,210', visitors: '9,377', errors: '3' };
// Loads, waits for the session to expire, and loads again.
const twice = async (t) => {
  await load(t);
  await t.tick(7000);
  await load(t);
  await t.tick(5000);
};

export default [
  {
    id: 'loads', stage: 1,
    async run(t) {
      await load(t);
      await t.tick(3000);
      for (const [name, expected] of Object.entries(WHOLE)) t.ok(value(name).includes(expected), `the ${name} panel`, { expected, actual: value(name) });
    },
  },
  {
    id: 'one-refresh', stage: 1,
    async run(t) {
      await load(t);
      // Three refusals are in by now. The slow one is not.
      await t.tick(700);
      t.equal(refreshes(t), 1, 'refreshes for three refusals');
    },
  },
  {
    id: 'late', stage: 1,
    async run(t) {
      await load(t);
      await t.tick(3000);
      t.equal(refreshes(t), 1, 'refreshes in all');
      t.ok(value('errors').includes('3'), 'the errors panel', { actual: value('errors') });
    },
  },
  {
    id: 'again', stage: 1,
    async run(t) {
      await twice(t);
      t.ok(refreshes(t) >= 2, 'a refresh after the second expiry', { actual: refreshes(t) });
    },
  },
  {
    id: 'signed-out', stage: 1,
    async run(t) {
      await twice(t);
      t.ok(/sign|log|session/i.test(said()), 'a message asking you to sign in again', { actual: said() || 'nothing' });
      t.equal(refreshes(t), 2, 'refreshes in all');
      // Press Load once more, if there is still a button to press.
      const sent = t.requests().length;
      const [again] = t.all('button', 'Load');
      if (again) await t.click(again);
      await t.tick(3000);
      t.equal(t.requests().length, sent, 'requests sent after signing out');
    },
  },
];
