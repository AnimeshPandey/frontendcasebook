export default [
  {
    id: 'waits',
    name: "Loads only what intersects, once",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      const src = 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==';
      root.innerHTML = `<img data-src="${src}" alt="a"><img data-src="${src}" alt="b">`;
      const [a, b] = root.querySelectorAll('img');
      const seen = { watched: new Set(), stopped: false };
      let report;
      class Fake {
        constructor(callback, options) { report = (entries) => callback(entries, this); seen.margin = options.rootMargin; }
        observe(el) { seen.watched.add(el); }
        unobserve(el) { seen.watched.delete(el); }
        disconnect() { seen.stopped = true; }
      }
      const stop = window.answer.lazy(root, Fake);
      t.equal([a.hasAttribute('src'), b.hasAttribute('src'), seen.watched.size, seen.margin], [false, false, 2, '200px'], 'at first');
      report([{ target: a, isIntersecting: true }, { target: b, isIntersecting: false }]);
      t.equal([a.getAttribute('src') === src, a.hasAttribute('data-src'), b.hasAttribute('src'), seen.watched.size], [true, false, false, 1], 'after a comes near');
      stop();
      t.ok(seen.stopped || seen.watched.size === 0, 'stopped watching');
    },
  },
  {
    id: 'fallback',
    name: "Loads everything when there is no observer",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      root.innerHTML = '<img data-src="data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==" alt="a">';
      window.answer.lazy(root, null);
      t.equal(root.querySelector('img').hasAttribute('src'), true, 'loaded');
    },
  },
];
