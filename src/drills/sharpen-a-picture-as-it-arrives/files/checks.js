export default [
  {
    id: 'load',
    name: "Swaps only after the full image has loaded",
    async run(t) {
      const img = document.createElement('img');
      img.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==';
      const small = img.src;
      let loader;
      class Fake { constructor() { loader = this; } }
      window.answer.progressive(img, '/big.jpg', Fake);
      t.equal([img.src === small, img.className, loader.src], [true, 'loading', '/big.jpg'], 'while loading');
      loader.onload?.();
      t.equal([img.getAttribute('src'), img.className], ['/big.jpg', ''], 'after loading');
    },
  },
  {
    id: 'fail',
    name: "Keeps the placeholder on error, and cancel stops late events",
    async run(t) {
      const img = document.createElement('img');
      img.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==';
      const small = img.src;
      let loader;
      class Fake { constructor() { loader = this; } }
      window.answer.progressive(img, '/big.jpg', Fake);
      loader.onerror?.();
      t.equal([img.src === small, img.className], [true, 'failed'], 'after an error');
      img.className = '';
      const cancel = window.answer.progressive(img, '/other.jpg', Fake);
      cancel();
      loader.onload?.();
      t.equal([img.src === small, img.className], [true, ''], 'after cancel');
    },
  },
];
