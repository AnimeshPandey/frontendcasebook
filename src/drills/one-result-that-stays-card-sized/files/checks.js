export default [
  {
    id: "lone",
    name: "A lone result is one column wide",
    async run(t) {
      const frame = document.querySelector('.frame');
      frame.style.width = '660px';
      t.equal(Math.round(frame.querySelector('.cards > div').getBoundingClientRect().width), 212, 'card width in a 660px space');
      frame.style.width = '440px';
      t.equal(Math.round(frame.querySelector('.cards > div').getBoundingClientRect().width), 214, 'card width in a 440px space');
    },
  },
  {
    id: "full",
    name: "Three results fill the row",
    async run(t) {
      const frame = document.querySelector('.frame');
      frame.style.width = '660px';
      const cards = frame.querySelector('.cards');
      const first = cards.firstElementChild;
      cards.append(first.cloneNode(true), first.cloneNode(true));
      const widths = [...cards.children].map((c) => Math.round(c.getBoundingClientRect().width));
      cards.lastElementChild.remove();
      cards.lastElementChild.remove();
      t.equal(widths, [212, 212, 212], 'card widths');
    },
  },
  {
    id: "narrow",
    name: "Fits a space narrower than one card",
    async run(t) {
      const frame = document.querySelector('.frame');
      frame.style.width = '150px';
      t.ok(frame.querySelector('.cards').scrollWidth <= 150, 'nothing spills past 150px');
    },
  },
];
