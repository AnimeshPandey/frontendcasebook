export default [
  {
    id: 'as-written',
    name: "Shows markup as text",
    async run(t) {
      const root = document.createElement('div'); document.body.append(root);
      const text = '<img src=x onerror="alert(1)"> I <3 this';
      window.answer.render(root, { author: '<b>Ana</b>', text });
      t.equal(root.querySelectorAll('img, b').length, 0, 'elements made from the input');
      t.equal([root.querySelector('h3').textContent, root.querySelector('p').textContent], ['<b>Ana</b>', text], 'the words shown');
    },
  },
  {
    id: 'links',
    name: "Links only to web addresses",
    async run(t) {
      const root = document.createElement('div'); document.body.append(root);
      window.answer.render(root, { author: 'Ana', text: 'Hi', website: 'https://ana.example/' });
      t.equal(t.get('link', 'Ana', root).href, 'https://ana.example/', 'the link');
      for (const website of ['javascript:alert(1)', 'data:text/html,x', 'not an address']) {
        window.answer.render(root, { author: 'Ana', text: 'Hi', website });
        t.equal(root.querySelectorAll('a[href]').length, 0, `links for ${website}`);
      }
    },
  },
  {
    id: 'quote',
    name: "Keeps a quote mark from adding attributes",
    async run(t) {
      const root = document.createElement('div'); document.body.append(root);
      window.answer.render(root, { author: 'Ana', text: 'Hi', website: 'https://ana.example/" onmouseover="alert(1)' });
      t.equal(root.querySelector('[onmouseover]'), null, 'a handler added by the input');
    },
  },
];
