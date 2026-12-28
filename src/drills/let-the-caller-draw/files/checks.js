export default [
  {
    id: 'draws',
    name: "Draws with the state and redraws on flip",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      const make = ({ on, flip }) => { const b = document.createElement('button'); b.textContent = on ? 'On' : 'Off'; b.onclick = flip; return b; };
      const state = window.answer.toggle(root, make);
      await t.click(t.get('button', 'Off', root));
      t.equal([state.isOn(), root.children.length, t.text(root)], [true, 1, 'On'], 'after one press');
      await t.click(t.get('button', 'On', root));
      t.equal(state.isOn(), false, 'after two');
    },
  },
  {
    id: 'two',
    name: "Keeps two toggles apart and honours the start value",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      const other = document.body.appendChild(document.createElement('div'));
      let flips;
      const a = window.answer.toggle(root, ({ flip }) => { flips = flip; return document.createTextNode('x'); }, true);
      const b = window.answer.toggle(other, () => document.createTextNode('y'));
      flips();
      t.equal([a.isOn(), b.isOn()], [false, false], 'states');
    },
  },
  {
    id: 'focus',
    name: "Keeps focus across a redraw",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      const make = ({ on, flip }) => { const b = document.createElement('button'); b.id = 'power'; b.textContent = on ? 'On' : 'Off'; b.onclick = flip; return b; };
      window.answer.toggle(root, make);
      t.get('button', 'Off', root).focus();
      await t.press('Enter');
      t.ok(document.activeElement === t.get('button', 'On', root), 'focus on the new button');
    },
  },
];
