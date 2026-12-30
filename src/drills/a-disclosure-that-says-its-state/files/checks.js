export default [
  {
    id: "closed",
    name: "Starts closed, with a button inside a heading",
    async run(t) {
      const root = document.createElement('div'); document.body.append(root);
      window.answer.mount(root, 'Shipping', 'Two days.');
      const button = t.get('button', 'Shipping', root);
      t.equal([button.getAttribute('aria-expanded'), Boolean(button.closest('h1, h2, h3, h4, h5, h6')), button.tabIndex >= 0], ['false', true, true], 'state, inside a heading, reached by Tab');
      t.ok(button.getAttribute('aria-controls'), 'aria-controls on the button');
      t.ok(!root.querySelector(`[id="${button.getAttribute('aria-controls')}"]`)?.checkVisibility(), 'the panel is hidden');
    },
  },
  {
    id: "open",
    name: "Enter opens it and Space closes it",
    async run(t) {
      const root = document.createElement('div'); document.body.append(root);
      window.answer.mount(root, 'Shipping', 'Two days.');
      const button = t.get('button', 'Shipping', root);
      const panel = () => root.querySelector(`[id="${button.getAttribute('aria-controls')}"]`);
      button.focus();
      await t.press('Enter');
      t.equal([button.getAttribute('aria-expanded'), Boolean(panel()?.checkVisibility())], ['true', true], 'state and visible after Enter');
      t.equal(t.text(panel()), 'Two days.', 'the text in the panel');
      await t.press(' ');
      t.equal([button.getAttribute('aria-expanded'), Boolean(panel()?.checkVisibility())], ['false', false], 'state and visible after Space');
    },
  },
  {
    id: "two",
    name: "Two sections work on their own",
    async run(t) {
      const root = document.createElement('div'); document.body.append(root);
      window.answer.mount(root, 'Shipping', 'Two days.');
      window.answer.mount(root, 'Returns', 'Thirty days.');
      const first = t.get('button', 'Shipping', root);
      const second = t.get('button', 'Returns', root);
      await t.click(second);
      t.ok(second.getAttribute('aria-controls'), 'aria-controls on the button');
      const target = document.getElementById(second.getAttribute('aria-controls'));
      t.equal([t.text(target), target.checkVisibility()], ['Thirty days.', true], 'the panel the second button points at, and visible');
      t.equal([first.getAttribute('aria-expanded'), second.getAttribute('aria-expanded')], ['false', 'true'], 'the two states');
    },
  },
];
