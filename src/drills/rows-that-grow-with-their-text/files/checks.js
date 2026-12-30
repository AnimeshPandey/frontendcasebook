export default [
  {
    id: "floor",
    name: "A short row is still 80px",
    async run(t) {
      const last = document.querySelector('.tiles').lastElementChild;
      t.equal(Math.round(last.getBoundingClientRect().height), 80, 'height of the last tile');
    },
  },
  {
    id: "grow",
    name: "No tile cuts off or spills its text",
    async run(t) {
      const list = document.querySelector('.tiles');
      list.style.width = '240px';
      const spill = [...list.children].filter((el) => el.scrollHeight > el.clientHeight).length;
      const boxes = [...list.children].map((el) => el.getBoundingClientRect());
      const overlaps = boxes.filter((r, n) => boxes[n + 2] && r.bottom > boxes[n + 2].top + 0.5).length;
      list.style.width = '';
      t.equal(overlaps, 0, 'tiles covering the one below');
      t.equal(spill, 0, 'tiles with text outside them');
    },
  },
];
