export default [
  {
    id: 'debounce',
    name: "Waits for a pause and then searches once",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      const asked = [];
      window.answer.mount(root, async (q) => { asked.push(q); return [`${q}a`, `${q}b`]; }, 300);
      const box = t.get('combobox', 'Search', root);
      await t.type(box, 're', { gap: 50 });
      await t.tick(200);
      t.equal(asked, [], 'before the pause');
      await t.tick(200);
      t.equal(asked, ['re'], 'searches');
      t.equal(t.all('option', undefined, root).map((o) => t.text(o)), ['rea', 'reb'], 'options');
      t.equal(box.getAttribute('aria-expanded'), 'true', 'expanded');
    },
  },
  {
    id: 'stale',
    name: "A slow old answer never replaces a newer one",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      window.answer.mount(root, (q) => new Promise((done) => setTimeout(() => done([q]), q === 'a' ? 1000 : 50)), 100);
      const box = t.get('combobox', 'Search', root);
      await t.type(box, 'a');
      await t.tick(200);
      await t.type(box, 'b');
      await t.tick(1500);
      t.equal(t.all('option', undefined, root).map((o) => t.text(o)), ['ab'], 'options');
      await t.clear(box);
      await t.tick(500);
      t.equal(t.all('option', undefined, root).length, 0, 'after clearing');
    },
  },
  {
    id: 'keys',
    name: "Is driven by the arrow keys, Enter and Escape",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      window.answer.mount(root, async () => ['one', 'two'], 10);
      const box = t.get('combobox', 'Search', root);
      await t.type(box, 'o');
      await t.tick(50);
      const selected = () => t.all('option', undefined, root).map((o) => o.getAttribute('aria-selected') === 'true');
      await t.press('ArrowUp');
      t.equal(selected(), [false, true], 'up from the input');
      await t.press('ArrowDown');
      t.equal(selected(), [true, false], 'wraps');
      await t.press('Enter');
      t.equal([box.value, t.all('option', undefined, root).length, box.getAttribute('aria-expanded')], ['one', 0, 'false'], 'after Enter');
      await t.type(box, 'x');
      await t.tick(50);
      await t.press('Escape');
      t.equal(t.all('option', undefined, root).length, 0, 'after Escape');
      await t.type(box, 'y');
      await t.tick(50);
      await t.click(t.get('option', 'two', root));
      t.equal([box.value, t.all('option', undefined, root).length], ['two', 0], 'after a click');
    },
  },
];
