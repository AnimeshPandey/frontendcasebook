export default [
  {
    id: "cards",
    name: "Three cards side by side",
    async run(t) {
      const frame = document.querySelector('.frame');
      const box = (el) => el.getBoundingClientRect();
      frame.style.width = '600px';
      const tops = [...frame.querySelectorAll('.plan')].map((el) => Math.round(box(el).top));
      t.equal(tops, [tops[0], tops[0], tops[0]], 'card tops');
    },
  },
  {
    id: "text",
    name: "The descriptions start on one line",
    async run(t) {
      const frame = document.querySelector('.frame');
      const box = (el) => el.getBoundingClientRect();
      frame.style.width = '600px';
      const tops = [...frame.querySelectorAll('.plan p')].map((el) => Math.round(box(el).top));
      t.equal(tops, [tops[0], tops[0], tops[0]], 'description tops');
    },
  },
  {
    id: "buttons",
    name: "The buttons sit on one line",
    async run(t) {
      const frame = document.querySelector('.frame');
      const box = (el) => el.getBoundingClientRect();
      frame.style.width = '600px';
      const tops = [...frame.querySelectorAll('.plan button')].map((el) => Math.round(box(el).top));
      t.equal(tops, [tops[0], tops[0], tops[0]], 'button tops');
    },
  },
  {
    id: "longer",
    name: "It still works when the words change",
    async run(t) {
      const frame = document.querySelector('.frame');
      const box = (el) => el.getBoundingClientRect();
      frame.style.width = '600px';
      const title = frame.querySelector('h3');
      const before = title.textContent;
      title.textContent = 'Free for one person and one project, with a week of history, exports once a month, help from other members on the forum, and a reminder before anything you made is removed for good';
      const tops = (selector) => [...frame.querySelectorAll(selector)].map((el) => Math.round(box(el).top));
      const lined = ['.plan p', '.plan button'].every((selector) => new Set(tops(selector)).size === 1);
      const clipped = [...frame.querySelectorAll('h3, .plan p')].some((el) => el.scrollHeight > el.clientHeight + 4 || el.scrollWidth > el.clientWidth + 1);
      const widths = [...frame.querySelectorAll('.plan')].map((el) => Math.round(box(el).width));
      title.textContent = before;
      t.ok(lined, 'descriptions and buttons still line up');
      t.ok(!clipped, 'no title or description is cut or spills');
      t.equal(widths, [widths[0], widths[0], widths[0]], 'card widths');
    },
  },
];
