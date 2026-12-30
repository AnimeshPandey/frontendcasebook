export const load = (code) => new Function(`${code}\nreturn createFeed;`)();

const world = (limit = 100) => {
  const frames = [];
  const drawn = [];
  const asked = [];
  const env = {
    frame: (run) => frames.push(run),
    draw: (view) => drawn.push({ ...view }),
    history: (afterId, done) => asked.push({ afterId, done }),
    limit,
  };
  const refresh = () => frames.splice(0).forEach((run) => run());
  return { env, drawn, asked, refresh, last: () => drawn.at(-1) };
};

const feed = (create, w, ...prices) => {
  const made = create(w.env);
  prices.forEach((price, i) => made.trade({ id: i + 1, price }));
  return made;
};

const check = (name, body) => ({
  name,
  passes(createFeed) {
    try {
      return body(createFeed);
    } catch {
      return false;
    }
  },
});

const alike = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const view = (got, price, high, low, live) => !!got && got.price === price && got.high === high && got.low === low && got.live === live;

export const checks = [
  check('Many trades before a refresh make one drawing, with its high and low', (create) => {
    const w = world();
    feed(create, w, 100, 112, 96, 104);
    const waited = w.drawn.length === 0;
    w.refresh();
    return waited && w.drawn.length === 1 && view(w.last(), 104, 112, 96, true);
  }),
  check('A quiet refresh draws nothing, and the next high and low start again', (create) => {
    const w = world();
    const f = feed(create, w, 100, 120);
    w.refresh();
    w.refresh();
    const quiet = w.drawn.length === 1;
    f.trade({ id: 3, price: 105 });
    w.refresh();
    return quiet && w.drawn.length === 2 && view(w.last(), 105, 105, 105, true);
  }),
  check('A trade you already have is ignored', (create) => {
    const w = world();
    const f = feed(create, w, 100, 101, 102);
    w.refresh();
    f.trade({ id: 2, price: 101 });
    f.trade({ id: 3, price: 102 });
    w.refresh();
    return alike(f.points(), [100, 101, 102]) && w.drawn.length === 1;
  }),
  check('A dropped feed is not called live, and missed trades are filled in order', (create) => {
    const w = world();
    const f = feed(create, w, 100, 101);
    w.refresh();
    f.drop();
    w.refresh();
    const down = view(w.last(), 101, 101, 101, false);
    f.reconnect();
    f.trade({ id: 5, price: 108 });
    w.refresh();
    const held = alike(f.points(), [100, 101]) && w.asked.length === 1 && w.asked[0].afterId === 2 && w.last().live === false;
    w.asked[0].done([{ id: 3, price: 92 }, { id: 4, price: 96 }, { id: 5, price: 108 }]);
    w.refresh();
    return down && held && alike(f.points(), [100, 101, 92, 96, 108]) && view(w.last(), 108, 108, 92, true);
  }),
  check('Trades that are gone for good leave a hole', (create) => {
    const w = world();
    const f = feed(create, w, 100, 101);
    f.drop();
    f.reconnect();
    f.trade({ id: 90, price: 108 });
    w.asked[0].done(null);
    w.refresh();
    return alike(f.points(), [100, 101, null, 108]) && w.last().live === true && w.last().price === 108;
  }),
  check('No more points are kept than the limit', (create) => {
    const w = world(3);
    const f = feed(create, w, 1, 2, 3, 4, 5);
    w.refresh();
    return alike(f.points(), [3, 4, 5]) && view(w.last(), 5, 5, 1, true);
  }),
];
