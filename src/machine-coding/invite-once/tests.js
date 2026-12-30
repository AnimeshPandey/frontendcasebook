const box = (t) => t.get('textbox', 'Email address');
const button = () => document.querySelector('form button');
const send = (t) => t.click(button());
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
      t.equal(button().disabled, true, 'the button is disabled while sending');
      await t.tick(1500);
      t.equal(button().disabled, false, 'the button is enabled again afterwards');
    },
  },
  {
    id: 'keeps-address', stage: 1,
    async run(t) {
      await t.type(box(t), 'ana@example.test');
      await send(t);
      await t.tick(1500);
      t.equal(box(t).value, 'ana@example.test', 'the address in the box');
      t.ok(said(), 'a message in a status or alert region');
    },
  },
  {
    id: 'same-key', stage: 1,
    async run(t) {
      await t.type(box(t), 'ana@example.test');
      await send(t);
      await t.tick(1500);
      await send(t);
      await t.tick(1000);
      t.equal(window.__server.created, ['ana@example.test'], 'invitations created');
      t.equal(t.requests('/invites').length, 2, 'requests sent');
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
];
