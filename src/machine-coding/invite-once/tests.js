const box = (t) => t.get('textbox', 'Email address');
const button = () => document.querySelector('form button');
const send = (t) => t.click(button());
const off = () => button().disabled || button().getAttribute('aria-disabled') === 'true';
const invite = async (t, email) => {
  await t.clear(box(t));
  await t.type(box(t), email);
  await send(t);
};
const said = () => [...document.querySelectorAll('[role="status"], [role="alert"]')].map((el) => el.textContent.trim()).join('');

export default [
  {
    id: 'one-request', stage: 1,
    async run(t) {
      await t.type(box(t), 'ana@example.test');
      await send(t);
      await t.tick(50);
      await send(t);
      await t.tick(1500);
      t.equal(t.requests('/invites').length, 1, 'requests sent');
    },
  },
  {
    id: 'shows-sending', stage: 1,
    async run(t) {
      await t.type(box(t), 'ana@example.test');
      await send(t);
      await t.tick(50);
      t.equal(off(), true, 'the button is disabled while sending');
      await t.tick(1500);
      t.equal(off(), false, 'the button is enabled again afterwards');
    },
  },
  {
    id: 'keeps-address', stage: 1,
    async run(t) {
      await t.type(box(t), 'ana@example.test');
      await send(t);
      await t.tick(50);
      const during = said();
      await t.tick(1500);
      t.equal(box(t).value, 'ana@example.test', 'the address in the box');
      t.ok(said() && said() !== during, 'a status or alert message about the failure', { actual: said() || 'nothing' });
    },
  },
  {
    id: 'same-key', stage: 1,
    async run(t) {
      await invite(t, 'ana@example.test');
      await t.tick(1500);
      await invite(t, 'bo@example.test');
      await t.tick(1000);
      await invite(t, 'ana@example.test');
      await t.tick(1000);
      t.equal(window.__server.created, ['ana@example.test', 'bo@example.test'], 'invitations created');
      t.equal(t.requests('/invites').length, 3, 'requests sent');
    },
  },
  {
    id: 'new-key', stage: 1,
    async run(t) {
      await t.type(box(t), 'ana@example.test');
      await send(t);
      await t.tick(1500);
      await t.clear(box(t));
      await t.type(box(t), 'bo@example.test');
      await send(t);
      await t.tick(1000);
      t.equal(window.__server.created, ['ana@example.test', 'bo@example.test'], 'invitations created');
    },
  },
  {
    id: 'random-key', stage: 1,
    async run(t) {
      await invite(t, 'ana@example.test');
      await t.tick(1500);
      const key = t.requests('/invites')[0]?.key;
      t.ok(key && !String(key).includes('ana'), 'a key that does not contain the address', { actual: key ?? 'no key' });
    },
  },
];
