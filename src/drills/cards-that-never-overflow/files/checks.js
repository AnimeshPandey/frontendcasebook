export default [
  {
    id: "narrow",
    name: "Fits a space narrower than one card",
    async run(t) {
      const frame = document.querySelector('.frame');
      const box = (el) => el.getBoundingClientRect();
      frame.style.width = '180px';
      const cards = frame.querySelector('.cards');
      t.ok(cards.scrollWidth <= 180, 'nothing spills past 180px');
      t.equal([...cards.children].map((li) => Math.round(box(li).width)), [180, 180, 180, 180, 180, 180], 'card widths');
    },
  },
  {
    id: "two",
    name: "Two columns when two fit",
    async run(t) {
      const frame = document.querySelector('.frame');
      const box = (el) => el.getBoundingClientRect();
      frame.style.width = '500px';
      const items = [...frame.querySelectorAll('.cards li')];
      t.equal(items.filter((li) => Math.abs(box(li).top - box(items[0]).top) < 1).length, 2, 'cards in the first row');
      t.equal(Math.round(box(items[0]).width), 244, 'card width');
    },
  },
  {
    id: "three",
    name: "Three columns when three fit",
    async run(t) {
      const frame = document.querySelector('.frame');
      const box = (el) => el.getBoundingClientRect();
      frame.style.width = '700px';
      const items = [...frame.querySelectorAll('.cards li')];
      t.equal(items.filter((li) => Math.abs(box(li).top - box(items[0]).top) < 1).length, 3, 'cards in the first row');
    },
  },
];
