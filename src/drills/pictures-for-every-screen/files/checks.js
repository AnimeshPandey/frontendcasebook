export default [
  {
    id: 'markup',
    name: "Builds both lists, smallest first",
    async run(t) {
      const widths = [1200, 480, 800];
      const el = window.answer.picture({ name: '/img/dune', widths, width: 1200, height: 800, alt: 'A dune at dawn', sizes: '(min-width: 60em) 50vw, 100vw' });
      const source = el.querySelector('source');
      const img = el.querySelector('img');
      const list = (el) => el.getAttribute('srcset').split(',').map((s) => s.trim()).join(', ');
      t.equal([source.type, list(source)], ['image/avif', '/img/dune-480.avif 480w, /img/dune-800.avif 800w, /img/dune-1200.avif 1200w'], 'source');
      t.equal(list(img), '/img/dune-480.jpg 480w, /img/dune-800.jpg 800w, /img/dune-1200.jpg 1200w', 'img srcset');
      t.equal([img.getAttribute('src'), img.alt, img.getAttribute('width'), img.getAttribute('height')], ['/img/dune-1200.jpg', 'A dune at dawn', '1200', '800'], 'img');
      t.equal([img.getAttribute('loading'), img.getAttribute('decoding'), img.getAttribute('sizes'), source.getAttribute('sizes')], ['lazy', 'async', '(min-width: 60em) 50vw, 100vw', '(min-width: 60em) 50vw, 100vw'], 'loading and sizes');
      t.equal(widths.join(), '1200,480,800', 'the input');
    },
  },
];
