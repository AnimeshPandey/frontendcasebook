export const load = (code) => new Function(`${code}\nreturn createFeed;`)();

const batch = (from, to) => Array.from({ length: to - from + 1 }, (_, n) => ({ id: from + n }));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const ids = (list) => list.map((id) => ({ id }));

const check = (name, body) => ({
  name,
  async passes(create) {
    try {
      return !!body(create(3), create);
    } catch {
      return false;
    }
  },
});

export const checks = [
  check('While you follow, only the newest rows stay', (feed, create) => {
    feed.add(batch(1, 1));
    feed.add(batch(2, 2));
    const two = same(feed.view().rows, [1, 2]);
    feed.add(batch(3, 3));
    feed.add(batch(4, 4));
    const wider = create(5);
    wider.add(batch(1, 9));
    const gaps = create(3);
    gaps.add(ids([7, 20, 31, 90]));
    return two && same(feed.view().rows, [2, 3, 4]) && same(wider.view().rows, [5, 6, 7, 8, 9]) && same(gaps.view().rows, [20, 31, 90]);
  }),
  check('While you read, the rows do not change', (feed, create) => {
    feed.add(batch(1, 3));
    feed.read(true);
    feed.add(batch(4, 9));
    const short = create(3);
    short.add(batch(1, 2));
    short.read(true);
    short.add(batch(3, 9));
    return same(feed.view().rows, [1, 2, 3]) && same(short.view().rows, [1, 2]);
  }),
  check('It counts everything that arrived while you read', (feed) => {
    feed.add(batch(1, 3));
    feed.read(true);
    feed.add(batch(4, 5003));
    feed.read(true);
    feed.add(batch(5004, 5004));
    return feed.view().unseen === 5001;
  }),
  check('Going back shows the newest and clears the count', (feed) => {
    feed.add(batch(1, 3));
    feed.read(true);
    feed.read(false);
    const quiet = same(feed.view().rows, [1, 2, 3]);
    feed.read(true);
    feed.add(batch(4, 4));
    feed.read(false);
    const one = same(feed.view().rows, [2, 3, 4]);
    feed.read(true);
    feed.add(batch(5, 9));
    feed.read(false);
    const { rows, unseen } = feed.view();
    return quiet && one && same(rows, [7, 8, 9]) && unseen === 0;
  }),
  check('A flood never grows the page past its limit', (feed) => {
    feed.add(batch(1, 10000));
    return same(feed.view().rows, [9998, 9999, 10000]);
  }),
  check('Your own messages are kept, however far they scroll', (feed) => {
    feed.add([{ id: 1, mine: true }, { id: 2, mine: true }]);
    feed.add(batch(3, 50));
    feed.read(true);
    feed.add([{ id: 51, mine: true }, { id: 52, mine: true }, ...batch(53, 60)]);
    feed.read(false);
    return same([...feed.view().mine].sort((a, b) => a - b), [1, 2, 51, 52]);
  }),
];
