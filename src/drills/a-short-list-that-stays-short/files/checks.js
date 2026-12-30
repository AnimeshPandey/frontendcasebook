export default [
  {
    id: "two",
    name: "Two rows are as tall as their text",
    async run(t) {
      const items = [...document.querySelectorAll('.panel > div')];
      t.ok(items.every((el) => el.getBoundingClientRect().height < 60), 'no row is stretched');
    },
  },
  {
    id: "top",
    name: "They sit at the top with the gap between them",
    async run(t) {
      const panel = document.querySelector('.panel');
      const [a, b] = [...panel.children].map((el) => el.getBoundingClientRect());
      t.equal(Math.round(panel.getBoundingClientRect().height), 400, 'panel height');
      t.equal(Math.round(a.top - panel.getBoundingClientRect().top), 0, 'space above the first row');
      t.equal(Math.round(b.top - a.bottom), 8, 'space between the rows');
    },
  },
  {
    id: "many",
    name: "A long list still scrolls inside the panel",
    async run(t) {
      const panel = document.querySelector('.panel');
      const added = Array.from({ length: 20 }, () => panel.firstElementChild.cloneNode(true));
      panel.append(...added);
      const state = [Math.round(panel.getBoundingClientRect().height), panel.scrollHeight > panel.clientHeight];
      added.forEach((el) => el.remove());
      t.equal(state, [400, true], 'panel height, and whether it scrolls');
    },
  },
];
