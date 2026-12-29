export const load = (code) => new Function(`${code}\nreturn createFeed;`)();

const batch = (from, to) => Array.from({ length: to - from + 1 }, (_, n) => ({ id: from + n }));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const check = (name, body) => ({
  name,
  async passes(create) {
    try {
      return !!body(create(3));
    } catch {
      return false;
    }
  },
});

export const checks = [
  check('While you follow, only the newest rows stay', (feed) => {
    feed.add(batch(1, 2));
    feed.add(batch(3, 5));
    return same(feed.view().rows, [3, 4, 5]);
  }),
  check('While you read, the rows do not change', (feed) => {
    feed.add(batch(1, 3));
    feed.read(true);
    feed.add(batch(4, 9));
    return same(feed.view().rows, [1, 2, 3]);
  }),
  check('It counts everything that arrived while you read', (feed) => {
    feed.add(batch(1, 3));
    feed.read(true);
    feed.add(batch(4, 5003));
    feed.add(batch(5004, 5004));
    return feed.view().unseen === 5001;
  }),
  check('Going back shows the newest and clears the count', (feed) => {
    feed.add(batch(1, 3));
    feed.read(true);
    feed.add(batch(4, 9));
    feed.read(false);
    const { rows, unseen } = feed.view();
    return same(rows, [7, 8, 9]) && unseen === 0;
  }),
  check('A flood never grows the page past its limit', (feed) => {
    feed.add(batch(1, 200000));
    return same(feed.view().rows, [199998, 199999, 200000]);
  }),
  check('Your own messages are kept, however far they scroll', (feed) => {
    feed.add([{ id: 1, mine: true }, { id: 2, mine: true }]);
    feed.add(batch(3, 50));
    feed.read(true);
    feed.add([{ id: 51, mine: true }, { id: 52, mine: true }, ...batch(53, 60)]);
    feed.read(false);
    return same(feed.view().mine, [1, 2, 51, 52]);
  }),
];
