const box = () => document.querySelector('input');
const names = (t) => t.all('listitem').map(t.text);
const said = () => [...document.querySelectorAll('[role="status"], [role="alert"]')].map((el) => el.textContent.trim()).join('');
const ANN = ['Anna Rao', 'Annika Berg'];
const settle = (t) => t.tick(5000);
const sent = async (t, count) => { for (let w = 0; w < 5000 && t.requests('/people').length < count; w += 50) await t.tick(50); };

export default [
  {
    id: 'latest', stage: 1,
    async run(t) {
      await t.type(box(), 'a');
      await sent(t, 1);
      await t.type(box(), 'nn');
      await settle(t);
      t.equal(names(t), ANN, 'the list for ann');
    },
  },
  {
    id: 'pause', stage: 1,
    async run(t) {
      await t.type(box(), 'ann', { gap: 80 });
      await settle(t);
      t.equal(t.requests('/people').length, 1, 'requests for three quick letters');
      t.equal(names(t), ANN, 'the list');
    },
  },
  {
    id: 'empty', stage: 1,
    async run(t) {
      await t.type(box(), 'a');
      await sent(t, 1);
      await t.clear(box());
      await settle(t);
      t.equal(names(t), [], 'the list after emptying the box');
      t.equal(t.requests('/people').length, 1, 'requests, none of them for an empty box');
    },
  },
  {
    id: 'nobody', stage: 1,
    async run(t) {
      await t.type(box(), 'ann');
      await settle(t);
      const before = said();
      await t.clear(box());
      await t.type(box(), 'zed');
      await settle(t);
      t.equal(names(t), [], 'the list');
      t.ok(said() && said() !== before, 'a status message about finding nobody', { actual: said() || 'nothing' });
    },
  },
  {
    id: 'failure', stage: 1,
    async run(t) {
      await t.type(box(), 'bo');
      await t.tick(10);
      const during = said();
      await settle(t);
      t.ok(said() && said() !== during, 'a status or alert message about the failure', { actual: said() || 'nothing' });
      await t.clear(box());
      await t.type(box(), 'bo');
      await settle(t);
      t.equal(names(t), ['Bo Li'], 'the list on the next try');
    },
  },
];
