export default [
  {
    id: 'loads',
    name: "Waits as print, then applies to all",
    async run(t) {
      const doc = document.implementation.createHTMLDocument('x');
      const promise = window.answer.loadStyle(doc, '/extra.css');
      const link = doc.head.querySelector('link');
      t.equal([link.rel, link.getAttribute('href'), link.media], ['stylesheet', '/extra.css', 'print'], 'while loading');
      t.equal(window.answer.loadStyle(doc, '/extra.css') === promise, true, 'same promise');
      t.equal(doc.head.querySelectorAll('link').length, 1, 'links');
      link.dispatchEvent(new Event('load'));
      t.equal((await promise) === link, true, 'resolves with the link');
      t.equal(link.media, 'all', 'after loading');
    },
  },
  {
    id: 'fails',
    name: "Rejects, cleans up and lets you try again",
    async run(t) {
      const doc = document.implementation.createHTMLDocument('x');
      const first = window.answer.loadStyle(doc, '/gone.css');
      const outcome = first.then(() => 'resolved', () => 'rejected');
      doc.head.querySelector('link').dispatchEvent(new Event('error'));
      t.equal(await outcome, 'rejected', 'the promise');
      t.equal(doc.head.querySelectorAll('link').length, 0, 'the link');
      const second = window.answer.loadStyle(doc, '/gone.css');
      second.catch(() => {});
      t.equal([second !== first, doc.head.querySelectorAll('link').length], [true, 1], 'a new try');
    },
  },
];
