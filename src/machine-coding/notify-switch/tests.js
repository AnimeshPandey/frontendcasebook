const toggle = (t) => t.get('switch', 'Email me about replies');
const state = (t) => toggle(t).getAttribute('aria-checked');
const press = (t) => t.click(toggle(t));
const said = () => [...document.querySelectorAll('[role="status"], [role="alert"]')].map((el) => el.textContent.trim()).join('');
// Two saves that work, so that the third, which fails, turns the switch from off to on.
const twice = async (t) => {
  await press(t);
  await t.tick(1500);
  await press(t);
  await t.tick(600);
};

export default [
  {
    id: 'at-once', stage: 1,
    async run(t) {
      await press(t);
      t.equal(state(t), 'true', 'aria-checked straight after the press');
    },
  },
  {
    id: 'says-state', stage: 1,
    async run(t) {
      t.equal(state(t), 'false', 'aria-checked before any press');
      await press(t);
      await t.tick(1500);
      t.equal(state(t), 'true', 'aria-checked once saved');
    },
  },
  {
    id: 'last-wins', stage: 1,
    async run(t) {
      await press(t);
      await t.tick(100);
      await press(t);
      await t.tick(3000);
      t.equal(state(t), 'false', 'the switch');
      t.equal(window.__server.on, false, 'the setting on the server');
    },
  },
  {
    id: 'rolls-back', stage: 1,
    async run(t) {
      await twice(t);
      await press(t);
      await t.tick(1000);
      t.equal(state(t), 'false', 'the switch after the failed save');
      t.equal(window.__server.on, false, 'the setting on the server');
      t.ok(said(), 'a message in a status or alert region');
    },
  },
  {
    id: 'recovers', stage: 1,
    async run(t) {
      await twice(t);
      await press(t);
      await t.tick(1000);
      await press(t);
      await t.tick(1000);
      t.equal(state(t), 'true', 'the switch');
      t.equal(window.__server.on, true, 'the setting on the server');
    },
  },
];
