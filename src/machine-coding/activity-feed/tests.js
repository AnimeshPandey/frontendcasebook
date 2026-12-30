const rows = (t) => t.all('listitem').map(t.text);
const older = () => document.querySelector('button');
const press = (t) => t.click(older());
const said = () => [...document.querySelectorAll('[role="status"], [role="alert"]')].map((el) => el.textContent.trim()).join('');
const FIRST = ['Signed in from a new phone', 'Password changed', 'Added a payment card'];
const SECOND = ['Invited a colleague', 'Password changed'];
// The second page fails once, so it takes two presses.
const second = async (t) => {
  await t.tick(500);
  await press(t);
  await t.tick(500);
  await press(t);
  await t.tick(500);
};

export default [
  {
    id: 'first-page', stage: 1,
    async run(t) {
      await t.tick(500);
      t.equal(rows(t), FIRST, 'the rows');
    },
  },
  {
    id: 'one-load', stage: 1,
    async run(t) {
      await t.tick(500);
      await press(t);
      // Later than a double click, and still before the reply.
      await t.tick(300);
      await press(t);
      await t.tick(1000);
      t.equal(t.requests('after=c7').length, 1, 'requests for the second page');
    },
  },
  {
    id: 'retry', stage: 1,
    async run(t) {
      await t.tick(500);
      const before = said();
      await press(t);
      await t.tick(20);
      const during = said();
      await t.tick(500);
      t.equal(rows(t), FIRST, 'the rows after the failure');
      t.ok(said() && said() !== before && said() !== during, 'a status or alert message about the failure', { actual: said() || 'nothing' });
      await press(t);
      await t.tick(500);
      t.equal(rows(t).slice(-2), SECOND, 'the last two rows after asking again');
    },
  },
  {
    id: 'no-repeats', stage: 1,
    async run(t) {
      await second(t);
      t.equal(rows(t), [...FIRST, ...SECOND], 'the rows after two pages');
    },
  },
  {
    id: 'the-end', stage: 1,
    async run(t) {
      await second(t);
      await press(t);
      await t.tick(500);
      t.equal(rows(t).slice(-2), ['Signed in', 'Account created'], 'the oldest rows');
      const button = older();
      const gone = !button || button.disabled || !button.checkVisibility({ checkVisibilityCSS: true, visibilityProperty: true });
      t.ok(gone, 'the button is gone, hidden or disabled', { actual: 'it can still be pressed' });
    },
  },
];
