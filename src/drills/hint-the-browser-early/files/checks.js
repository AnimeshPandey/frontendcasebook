export default [
  {
    id: 'kinds',
    name: "Sets what each kind needs",
    async run(t) {
      const doc = document.implementation.createHTMLDocument('x');
      const a = window.answer.hint(doc, { kind: 'preconnect', url: 'https://cdn.example/a/b.js' });
      const b = window.answer.hint(doc, { kind: 'preload', url: 'https://cdn.example/f.woff2', as: 'font', type: 'font/woff2' });
      const c = window.answer.hint(doc, { kind: 'prefetch', url: 'https://cdn.example/next.js' });
      t.equal([a.rel, a.getAttribute('href')], ['preconnect', 'https://cdn.example'], 'preconnect');
      t.equal([b.rel, b.getAttribute('as'), b.getAttribute('crossorigin'), b.type], ['preload', 'font', 'anonymous', 'font/woff2'], 'font preload');
      t.equal([c.rel, c.getAttribute('href'), c.hasAttribute('as')], ['prefetch', 'https://cdn.example/next.js', false], 'prefetch');
      t.equal(doc.head.querySelectorAll('link').length, 3, 'links');
    },
  },
  {
    id: 'once',
    name: "Adds each hint once and refuses a preload without as",
    async run(t) {
      const doc = document.implementation.createHTMLDocument('x');
      const first = window.answer.hint(doc, { kind: 'preconnect', url: 'https://cdn.example/a' });
      const again = window.answer.hint(doc, { kind: 'preconnect', url: 'https://cdn.example/b' });
      t.equal([first === again, doc.head.querySelectorAll('link').length], [true, 1], 'one link');
      let name = 'no error';
      try { window.answer.hint(doc, { kind: 'preload', url: 'https://cdn.example/x' }); } catch (e) { name = e.name; }
      t.equal(name, 'TypeError', 'the error');
    },
  },
];
