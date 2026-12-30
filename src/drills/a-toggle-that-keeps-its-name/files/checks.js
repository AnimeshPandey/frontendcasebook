export default [
  {
    id: "button",
    name: "A button called Mute, not pressed at first",
    async run(t) {
      const root = document.createElement('div'); document.body.append(root);
      window.answer.mount(root);
      const button = t.get('button', 'Mute', root);
      t.equal([button.tagName, button.getAttribute('aria-pressed'), button.tabIndex >= 0], ['BUTTON', 'false', true], 'the element, its state, and whether Tab reaches it');
    },
  },
  {
    id: "press",
    name: "Enter and Space switch it on and off",
    async run(t) {
      const root = document.createElement('div'); document.body.append(root);
      window.answer.mount(root);
      const button = t.get('button', 'Mute', root);
      button.focus();
      await t.press('Enter');
      t.equal(button.getAttribute('aria-pressed'), 'true', 'state after Enter');
      await t.press(' ');
      t.equal(button.getAttribute('aria-pressed'), 'false', 'state after Space');
    },
  },
  {
    id: "name",
    name: "The name stays the same",
    async run(t) {
      const root = document.createElement('div'); document.body.append(root);
      window.answer.mount(root);
      const button = t.get('button', 'Mute', root);
      await t.click(button);
      t.equal([button.getAttribute('aria-pressed'), t.name(button)], ['true', 'Mute'], 'state and name after a press');
    },
  },
];
