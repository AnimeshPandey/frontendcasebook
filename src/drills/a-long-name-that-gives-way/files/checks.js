export default [
  {
    id: "button",
    name: "The button stays inside the row",
    async run(t) {
      const frame = document.querySelector('.frame');
      const box = (el) => el.getBoundingClientRect();
      frame.style.width = '280px';
      const row = frame.querySelector('.row');
      t.ok(box(row.querySelector('button')).right <= box(row).right + 1, 'button inside the row');
      t.ok(row.scrollWidth <= 280, 'no overflow');
    },
  },
  {
    id: "room",
    name: "The name uses all the room there is",
    async run(t) {
      const frame = document.querySelector('.frame');
      const box = (el) => el.getBoundingClientRect();
      for (const width of ['280px', '400px']) {
        frame.style.width = width;
        const gap = box(frame.querySelector('button')).left - box(frame.querySelector('.name')).right;
        t.ok(Math.abs(gap - 8) <= 2, `at ${width} the name ends 8px before the button (${Math.round(gap)}px)`);
      }
    },
  },
  {
    id: "cut",
    name: "The name is cut with an ellipsis, on one line",
    async run(t) {
      const frame = document.querySelector('.frame');
      const box = (el) => el.getBoundingClientRect();
      frame.style.width = '280px';
      const name = frame.querySelector('.name');
      t.ok(name.scrollWidth > name.clientWidth, 'the name is truncated');
      t.ok(box(name).height < 30, 'one line');
      t.equal(getComputedStyle(name).textOverflow, 'ellipsis', 'text-overflow');
    },
  },
  {
    id: "avatar",
    name: "The avatar keeps its shape",
    async run(t) {
      const frame = document.querySelector('.frame');
      const box = (el) => el.getBoundingClientRect();
      frame.style.width = '280px';
      const avatar = box(frame.querySelector('.avatar'));
      t.equal([Math.round(avatar.width), Math.round(avatar.height)], [32, 32], 'avatar size');
    },
  },
];
