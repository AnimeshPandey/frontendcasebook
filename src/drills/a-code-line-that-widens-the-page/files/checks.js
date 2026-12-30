export default [
  {
    id: "fits",
    name: "The layout stays inside 420px",
    async run(t) {
      const frame = document.querySelector('.frame');
      const box = (el) => el.getBoundingClientRect();
      frame.style.width = '420px';
      const main = frame.querySelector('main');
      t.ok(box(main).right <= box(frame).right + 1, 'the content column ends inside the frame');
    },
  },
  {
    id: "scrolls",
    name: "The long line scrolls in its own box",
    async run(t) {
      const frame = document.querySelector('.frame');
      const box = (el) => el.getBoundingClientRect();
      frame.style.width = '420px';
      const pre = frame.querySelector('pre');
      t.equal(getComputedStyle(pre).whiteSpace, 'pre', 'white-space of the code');
      t.ok(pre.scrollWidth > pre.clientWidth, 'the code box scrolls sideways');
      t.ok(['auto', 'scroll'].includes(getComputedStyle(pre).overflowX), 'the code can be scrolled to');
    },
  },
  {
    id: "columns",
    name: "The first column keeps its width",
    async run(t) {
      const frame = document.querySelector('.frame');
      const box = (el) => el.getBoundingClientRect();
      frame.style.width = '420px';
      const nav = frame.querySelector('nav');
      t.equal(Math.round(box(nav).width), 140, 'nav width');
      t.equal(Math.round(box(frame.querySelector('main')).right), Math.round(box(frame).right), 'main reaches the right edge');
    },
  },
];
