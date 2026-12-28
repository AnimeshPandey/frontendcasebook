export default [
  {
    id: 'roles',
    name: "Adds roles and links, and shows the first panel",
    async run(t) {
      const old = document.getElementById('root');
      const root = old.cloneNode(false);
      root.innerHTML = '<div><button data-tab="code">Code</button><button data-tab="tests">Tests</button><button data-tab="docs">Docs</button></div><section data-panel="code">Code here</section><section data-panel="tests">Tests here</section><section data-panel="docs">Docs here</section>';
      old.replaceWith(root);
      window.answer.mount(root);
      t.get('tablist', undefined, root);
      const tab = t.get('tab', 'Code', root);
      t.equal(tab.getAttribute('aria-selected'), 'true', 'the first tab');
      const panel = t.get('tabpanel', 'Code', root);
      t.equal([tab.getAttribute('aria-controls') === panel.id, t.all('tabpanel', undefined, root).length], [true, 1], 'the panel');
    },
  },
  {
    id: 'keys',
    name: "Moves with arrows, Home and End",
    async run(t) {
      const old = document.getElementById('root');
      const root = old.cloneNode(false);
      root.innerHTML = '<div><button data-tab="code">Code</button><button data-tab="tests">Tests</button><button data-tab="docs">Docs</button></div><section data-panel="code">Code here</section><section data-panel="tests">Tests here</section><section data-panel="docs">Docs here</section>';
      old.replaceWith(root);
      window.answer.mount(root);
      const chosen = () => t.all('tab', undefined, root).filter((el) => el.getAttribute('aria-selected') === 'true').map((el) => t.name(el)).join();
      t.get('tab', 'Code', root).focus();
      await t.press('ArrowLeft');
      t.equal(chosen(), 'Docs', 'wraps left');
      await t.press('ArrowRight');
      t.equal(chosen(), 'Code', 'wraps right');
      await t.press('End');
      t.ok(document.activeElement === t.get('tab', 'Docs', root), 'focus follows');
      await t.press('Home');
      t.equal(chosen(), 'Code', 'home');
      t.equal(t.all('tab', undefined, root).map((el) => el.tabIndex), [0, -1, -1], 'one tab stop');
    },
  },
  {
    id: 'click',
    name: "Selects on click",
    async run(t) {
      const old = document.getElementById('root');
      const root = old.cloneNode(false);
      root.innerHTML = '<div><button data-tab="code">Code</button><button data-tab="tests">Tests</button><button data-tab="docs">Docs</button></div><section data-panel="code">Code here</section><section data-panel="tests">Tests here</section><section data-panel="docs">Docs here</section>';
      old.replaceWith(root);
      window.answer.mount(root);
      await t.click(t.get('tab', 'Tests', root));
      t.get('tabpanel', 'Tests', root);
      t.equal(t.all('tabpanel', undefined, root).length, 1, 'panels shown');
    },
  },
];
