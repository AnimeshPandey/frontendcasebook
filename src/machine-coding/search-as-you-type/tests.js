const box = () => document.querySelector('input');
const names = (t) => t.all('listitem').map(t.text);
const said = () => [...document.querySelectorAll('[role="status"], [role="alert"]')].map((el) => el.textContent.trim()).join('');
const ANN = ['Anna Rao', 'Annika Berg'];
// What selecting everything and pasting does.
const replace = (text) => {
  box().value = text;
  box().dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertReplacementText' }));
};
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
      await t.type(box(), 'annika', { gap: 80 });
      await settle(t);
      t.equal(t.requests('/people').length, 1, 'requests for six quick letters');
      t.equal(names(t), ['Annika Berg'], 'the list');
    },
  },
  {
    id: 'empty', stage: 1,
    async run(t) {
      await t.type(box(), 'ann');
      await settle(t);
      t.equal(names(t), ANN, 'the list before emptying the box');
      await t.clear(box());
      await settle(t);
      t.equal(names(t), [], 'the list after emptying the box');
      // And again while a reply is still on its way.
      await t.type(box(), 'a');
      await sent(t, 2);
      await t.clear(box());
      await settle(t);
      t.equal(names(t), [], 'the list once the late reply is in');
      t.equal(t.requests('/people').length, 2, 'requests, none of them for an empty box');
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
      t.ok(said() !== before && /\b(no|nobody|none|nothing|zero|0)\b/i.test(said()), 'a message that nobody matches', { actual: said() || 'nothing' });
    },
  },
  {
    id: 'failure', stage: 1,
    async run(t) {
      await t.type(box(), 'ann');
      await settle(t);
      replace('bo');
      await settle(t);
      t.ok(/fail|error|wrong|could ?n.t|could not|unavailable|try again/i.test(said()), 'a message that the search failed', { actual: said() || 'nothing' });
      t.equal(names(t), [], 'the list, with nothing from the earlier search');
      await t.clear(box());
      await t.type(box(), 'bo');
      await settle(t);
      t.equal(names(t), ['Bo Li'], 'the list on the next try');
    },
  },
];
