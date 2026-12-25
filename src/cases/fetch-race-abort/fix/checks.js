const box = (t) => t.get('searchbox', 'Find a plant');
const names = (t) => t.all('listitem').map(t.text);

export default [
  {
    id: 'finds',
    name: 'A pasted name shows the plants that match',
    async run(t) {
      const el = box(t);
      el.value = 'rose';
      el.dispatchEvent(new Event('input', { bubbles: true }));
      await t.tick(1500);
      t.equal(names(t), ['Rose', 'Rosemary'], 'the plants on screen');
    },
  },
  {
    id: 'late-reply',
    name: 'A late reply never replaces a newer one',
    async run(t) {
      await t.type(box(t), 'ro');
      await t.tick(250);
      await t.type(box(t), 'se');
      await t.tick(1500);
      t.equal(names(t), ['Rose', 'Rosemary'], 'the plants on screen');
    },
  },
  {
    id: 'emptied',
    name: 'Clearing the box while a search runs leaves no list',
    async run(t) {
      await t.type(box(t), 'fig');
      await t.tick(300);
      await t.clear(box(t));
      await t.tick(2000);
      t.equal(names(t), [], 'the plants on screen');
    },
  },
  {
    id: 'cancelled',
    name: 'An older search is cancelled, not only ignored',
    async run(t) {
      await t.type(box(t), 'ro');
      await t.tick(250);
      await t.type(box(t), 'se');
      await t.tick(1500);
      const old = t.requests('/plants?q=ro').find((r) => r.path === '/plants?q=ro');
      t.equal(old?.aborted, true, 'whether the search for "ro" was cancelled');
    },
  },
];
