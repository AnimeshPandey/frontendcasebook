export default [
  {
    id: "own",
    name: "The card's own paragraphs are green",
    async run(t) {
      for (const p of document.querySelectorAll('.own')) {
        t.equal(getComputedStyle(p).color, 'rgb(0, 128, 0)', 'in the card: ' + p.textContent);
      }
    },
  },
  {
    id: "guest",
    name: "Text in the slot and outside the card keeps the page colour",
    async run(t) {
      for (const p of document.querySelectorAll('.guest, .outside')) {
        t.equal(getComputedStyle(p).color, 'rgb(0, 0, 0)', 'not the card: ' + p.textContent);
      }
    },
  },
  {
    id: "inner",
    name: "A card inside the slot is still styled",
    async run(t) {
      t.equal(getComputedStyle(document.querySelector('.inner')).color, 'rgb(0, 128, 0)', 'colour inside the inner card');
    },
  },
];
