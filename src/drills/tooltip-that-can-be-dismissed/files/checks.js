export default [
  {
    id: 'focus',
    name: "Shows on focus, hides on blur and on Escape",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      root.innerHTML = '<button>Save</button> <button>Other</button>';
      const [save, other] = root.querySelectorAll('button');
      window.answer.attach(save, 'Saves a draft');
      const tip = root.querySelector('[role="tooltip"]');
      t.equal([tip.hidden, save.getAttribute('aria-describedby') === tip.id, t.text(tip)], [true, true, 'Saves a draft'], 'at first');
      save.focus();
      t.equal(tip.hidden, false, 'on focus');
      await t.press('Escape');
      t.equal(tip.hidden, true, 'after Escape');
      other.focus();
      save.focus();
      other.focus();
      t.equal(tip.hidden, true, 'after blur');
    },
  },
  {
    id: 'pointer',
    name: "Stays open while the pointer is on it",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      root.innerHTML = '<button>Save</button>';
      const save = root.querySelector('button');
      window.answer.attach(save, 'Saves a draft');
      const tip = root.querySelector('[role="tooltip"]');
      const area = save.parentElement;
      const move = (type) => area.dispatchEvent(new PointerEvent(type));
      move('pointerenter');
      t.equal(tip.hidden, false, 'on enter');
      move('pointerleave');
      await t.tick(50);
      move('pointerenter');
      await t.tick(300);
      t.equal(tip.hidden, false, 'came back in time');
      move('pointerleave');
      await t.tick(200);
      t.equal(tip.hidden, true, 'after leaving');
      save.focus();
      move('pointerleave');
      await t.tick(300);
      t.equal(tip.hidden, false, 'focus keeps it open');
    },
  },
];
