export default [
  {
    id: "one",
    name: "At 300px there is one column",
    async run(t) {
      const frame = document.querySelector('.frame');
      const box = (el) => el.getBoundingClientRect();
      frame.style.width = '300px';
      const widths = [...frame.querySelectorAll('.cards > div')].map((el) => Math.round(box(el).width));
      t.equal(widths, [300, 300, 300, 300], 'card widths');
    },
  },
  {
    id: "three",
    name: "With three columns it takes two",
    async run(t) {
      const frame = document.querySelector('.frame');
      const box = (el) => el.getBoundingClientRect();
      frame.style.width = '700px';
      const cards = [...frame.querySelectorAll('.cards > div')];
      const one = box(cards[1]).width;
      t.ok(Math.abs(box(cards[0]).width - (2 * one + 12)) <= 1.5, 'the featured card is two columns wide');
      t.equal(Math.round(box(cards[1]).top), Math.round(box(cards[0]).top), 'one card sits beside it');
    },
  },
  {
    id: "edge",
    name: "The second column appears at exactly 412px",
    async run(t) {
      const frame = document.querySelector('.frame');
      const box = (el) => el.getBoundingClientRect();
      const widths = () => [...frame.querySelectorAll('.cards > div')].slice(0, 2).map((el) => Math.round(box(el).width));
      frame.style.width = '411px';
      const under = widths();
      frame.style.width = '412px';
      const at = widths();
      t.equal(under, [411, 411], 'at 411px');
      t.equal(at, [412, 200], 'at 412px');
    },
  },
  {
    id: "two",
    name: "With two columns it takes both",
    async run(t) {
      const frame = document.querySelector('.frame');
      const box = (el) => el.getBoundingClientRect();
      frame.style.width = '500px';
      const cards = [...frame.querySelectorAll('.cards > div')];
      t.equal(Math.round(box(cards[0]).width), 500, 'featured width');
      t.equal(Math.round(box(cards[1]).width), 244, 'next card width');
    },
  },
];
