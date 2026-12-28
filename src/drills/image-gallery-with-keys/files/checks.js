export default [
  {
    id: 'buttons',
    name: "Moves and wraps, and updates the name of the picture",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      const src = 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==';
      window.answer.mount(root, [{ src, alt: 'Red barn' }, { src, alt: 'Blue door' }, { src, alt: 'Green hill' }]);
      const shown = () => [t.name([...root.querySelectorAll('img')].find((img) => !img.closest('button'))), t.text(t.get('status', undefined, root))].join(', ');
      t.equal(shown(), 'Red barn, 1 of 3', 'at first');
      await t.click(t.get('button', 'Previous', root));
      t.equal(shown(), 'Green hill, 3 of 3', 'wrapping back');
      await t.click(t.get('button', 'Next', root));
      await t.click(t.get('button', 'Show Blue door', root));
      t.equal(shown(), 'Blue door, 2 of 3', 'a thumbnail');
      t.equal(t.get('button', 'Show Blue door', root).getAttribute('aria-current'), 'true', 'current');
      t.equal(root.querySelectorAll('[aria-current="true"]').length, 1, 'only one');
    },
  },
  {
    id: 'keys',
    name: "Answers the arrow keys",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      const src = 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==';
      window.answer.mount(root, [{ src, alt: 'A' }, { src, alt: 'B' }]);
      t.get('button', 'Next', root).focus();
      await t.press('ArrowRight');
      t.equal(t.name([...root.querySelectorAll('img')].find((img) => !img.closest('button'))), 'B', 'right');
      await t.press('ArrowRight');
      t.equal(t.name([...root.querySelectorAll('img')].find((img) => !img.closest('button'))), 'A', 'wraps');
      await t.press('ArrowLeft');
      t.equal(t.name([...root.querySelectorAll('img')].find((img) => !img.closest('button'))), 'B', 'left');
    },
  },
];
