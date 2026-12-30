export default [
  {
    id: "over",
    name: "A short caption lies over the bottom of the picture",
    async run(t) {
      const box = (el) => el.getBoundingClientRect();
      const card = document.querySelector('.card');
      const caption = card.querySelector('.caption');
      const picture = card.querySelector('.picture');
      t.equal(Math.round(box(caption).bottom), Math.round(box(picture).bottom), 'caption bottom');
      t.ok(box(caption).top > box(picture).top, 'caption inside the picture');
      t.equal(Math.round(box(picture).height), 130, 'picture height');
      t.equal(Math.round(box(card).height), 130, 'card height');
      const before = caption.textContent;
      caption.textContent = 'The harbour at six, with the boats still in and the stalls going up';
      const lines = [Math.round(box(caption).bottom), Math.round(box(picture).bottom), Math.round(box(card).height)];
      const mid = box(caption);
      const seen = document.elementFromPoint(mid.left + mid.width / 2, mid.top + mid.height / 2) === caption;
      caption.textContent = before;
      t.equal(lines, [lines[1], lines[1], 130], 'a few lines still end where the picture does');
      t.ok(seen, 'the caption can be seen over the picture');
    },
  },
  {
    id: "long",
    name: "A long caption makes the card taller",
    async run(t) {
      const box = (el) => el.getBoundingClientRect();
      const card = document.querySelector('.card');
      const caption = card.querySelector('.caption');
      const before = caption.textContent;
      caption.textContent = 'The harbour at six in the morning, after a night of rain, with the fishing boats still tied up, the market stalls being set out along the wall, one dog asleep on a coil of rope, the smell of bread from the corner shop, two children in yellow coats counting the gulls on the harbour roof and nobody else about at all for as far as anyone could see';
      const tall = box(caption).height > 130;
      const inside = box(caption).top >= box(card).top - 1 && box(caption).bottom <= box(card).bottom + 1;
      const clear = box(document.querySelector('.after')).top >= box(caption).bottom - 1;
      const shape = Math.round(box(card.querySelector('.picture')).width) <= Math.round(box(card).width);
      caption.textContent = before;
      t.ok(tall, 'the long caption is taller than the picture');
      t.ok(inside, 'the caption stays inside the card');
      t.ok(clear, 'the next paragraph is not covered');
      t.ok(shape, 'the picture is no wider than the card');
    },
  },
];
