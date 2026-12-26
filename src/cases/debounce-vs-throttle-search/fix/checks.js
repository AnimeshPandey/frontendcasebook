const box = (t) => t.get('searchbox', 'Find a plant');
const names = (t) => t.all('listitem').map(t.text);

export default [
  {
    id: 'finds',
    name: 'A typed word shows the plants that match',
    async run(t) {
      await t.type(box(t), 'rose', { gap: 80 });
      await t.tick(1500);
      t.equal(names(t), ['Rose', 'Rosemary'], 'the plants on screen');
    },
  },
  {
    id: 'one-request',
    name: 'Typing a word sends one search',
    async run(t) {
      await t.type(box(t), 'rose', { gap: 80 });
      await t.tick(1500);
      t.equal(t.requests('/plants').length, 1, 'searches sent');
    },
  },
  {
    id: 'waits',
    name: 'It waits for a pause, and not longer than half a second',
    async run(t) {
      await t.type(box(t), 'fig');
      await t.tick(150);
      t.equal(t.requests('/plants').length, 0, 'searches sent after 150 ms');
      await t.tick(400);
      t.equal(t.requests('/plants').length, 1, 'searches sent after 550 ms');
    },
  },
  {
    id: 'emptied',
    name: 'Clearing the box leaves no list',
    async run(t) {
      await t.type(box(t), 'fig');
      await t.tick(1000);
      await t.clear(box(t));
      await t.tick(1500);
      t.equal(names(t), [], 'the plants on screen');
    },
  },
];
