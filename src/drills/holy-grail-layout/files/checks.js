export default [
  {
    id: 'wide',
    name: "Three columns, with header and footer across",
    async run(t) {
      const frame = document.querySelector('.frame');
      frame.style.width = '600px';
      const box = (s) => frame.querySelector(s).getBoundingClientRect();
      const near = (a, b) => Math.abs(a - b) < 1;
      t.equal([box('header').width, box('footer').width].map(Math.round), [600, 600], 'header and footer widths');
      t.equal([box('nav').width, box('main').width, box('aside').width].map(Math.round), [150, 300, 150], 'column widths');
      t.ok(near(box('nav').top, box('main').top) && near(box('main').top, box('aside').top), 'one row');
      t.ok(near(box('nav').right, box('main').left) && near(box('main').right, box('aside').left), 'no gaps');
    },
  },
  {
    id: 'bottom',
    name: "The footer is at the bottom",
    async run(t) {
      const frame = document.querySelector('.frame');
      frame.style.width = '600px';
      const box = (s) => frame.querySelector(s).getBoundingClientRect();
      t.equal(Math.round(box('footer').bottom - box('.page').top), 400, 'footer bottom');
    },
  },
  {
    id: 'narrow',
    name: "Stacks in a narrow frame",
    async run(t) {
      const frame = document.querySelector('.frame');
      frame.style.width = '360px';
      const boxes = ['header', 'nav', 'main', 'aside', 'footer'].map((s) => frame.querySelector(s).getBoundingClientRect());
      t.equal(boxes.map((b) => Math.round(b.width)), [360, 360, 360, 360, 360], 'widths');
      t.ok(boxes.every((b, i) => i === 0 || b.top >= boxes[i - 1].bottom - 1), 'stacked in order');
    },
  },
];
