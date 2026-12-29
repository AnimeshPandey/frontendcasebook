export default [
  {
    id: "column",
    name: "The text keeps a centred column of 400px",
    async run(t) {
      const frame = document.querySelector('.frame');
      const box = (el) => el.getBoundingClientRect();
      frame.style.width = '900px';
      const p = box(frame.querySelector('p'));
      const left = p.left - box(frame).left;
      t.equal([Math.round(p.width), Math.round(left)], [400, 250], 'paragraph width and left edge');
    },
  },
  {
    id: "band",
    name: "The band runs from edge to edge",
    async run(t) {
      const frame = document.querySelector('.frame');
      const box = (el) => el.getBoundingClientRect();
      frame.style.width = '900px';
      const band = box(frame.querySelector('.band'));
      t.equal([Math.round(band.left - box(frame).left), Math.round(band.width)], [0, 900], 'band left edge and width');
    },
  },
  {
    id: "narrow",
    name: "On a phone the text keeps 16px of space",
    async run(t) {
      const frame = document.querySelector('.frame');
      const box = (el) => el.getBoundingClientRect();
      frame.style.width = '360px';
      const p = box(frame.querySelector('p'));
      t.equal([Math.round(p.left - box(frame).left), Math.round(p.width)], [16, 328], 'paragraph left edge and width');
      t.equal(Math.round(box(frame.querySelector('.band')).width), 360, 'band width');
      t.ok(frame.querySelector('.page').scrollWidth <= 360, 'no overflow');
    },
  },
];
