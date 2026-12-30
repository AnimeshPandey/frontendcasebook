export default [
  {
    id: "full",
    name: "Three rows with no holes",
    async run(t) {
      const tiles = [...document.querySelectorAll('.wall > div')];
      const rows = {};
      for (const el of tiles) {
        const r = el.getBoundingClientRect();
        (rows[Math.round(r.top)] ??= []).push(r.width);
      }
      const covered = Object.values(rows).map((w) => Math.round(w.reduce((sum, one) => sum + one, 0) + 8 * (w.length - 1)));
      const wall = document.querySelector('.wall').clientWidth;
      t.equal(covered, [wall, wall, wall], 'width covered by each row');
    },
  },
  {
    id: "wide",
    name: "Wide tiles stay two columns wide",
    async run(t) {
      const wall = document.querySelector('.wall');
      const one = wall.children[0].getBoundingClientRect().width;
      const two = wall.children[2].getBoundingClientRect().width;
      t.equal(Math.round(two), Math.round(one * 2 + 8), 'width of a wide tile');
    },
  },
];
