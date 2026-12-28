export const load = (code) => new Function(`${code}\nreturn createFeed;`)();

const TOPICS = ['cooking', 'cricket', 'repairs', 'cricket', 'music', 'cricket', 'cooking', 'cricket', 'repairs', 'music', 'cooking', 'repairs'];
const tick = () => new Promise((done) => setTimeout(done));

// A server that answers only when told to, three posts at a time.
function server() {
  const off = new Set();
  const held = [];
  const all = TOPICS.map((topic, i) => ({ id: i + 1, topic }));
  return {
    calls: 0,
    signal(topic, wanted) {
      if (wanted) off.delete(topic);
      else off.add(topic);
    },
    page({ after, number } = {}) {
      this.calls += 1;
      const list = all.filter((p) => !off.has(p.topic));
      const items = number === undefined ? list.filter((p) => p.id > (after ?? 0)).slice(0, 3) : list.slice((number - 1) * 3, number * 3);
      return new Promise((done) => held.push(() => done({ items: items.map((p) => ({ ...p })) })));
    },
    deliver() {
      for (const answer of held.splice(0)) answer();
    },
  };
}

async function load1(s, feed) {
  const done = feed.load();
  await tick();
  s.deliver();
  await done;
}

const take = (feed, n) => Array.from({ length: n }, () => feed.next()?.id ?? null).join(' ');
const screen = (feed) => feed.screen().map((p) => `${p.id}${p.marked ? '*' : ''}`).join(' ');

async function opened(create, pages = 1) {
  const s = server();
  const feed = create(s);
  for (let i = 0; i < pages; i += 1) await load1(s, feed);
  return { s, feed };
}

const check = (name, body) => ({
  name,
  async passes(create) {
    try {
      return await body(create);
    } catch {
      return false;
    }
  },
});

export const checks = [
  check('Shows the posts in order, page after page', async (create) => {
    const { s, feed } = await opened(create);
    if (take(feed, 3) !== '1 2 3') return false;
    await load1(s, feed);
    return take(feed, 3) === '4 5 6';
  }),
  check('A marked post stays in its place, and nothing above it moves', async (create) => {
    const { feed } = await opened(create);
    take(feed, 2);
    feed.hide(2);
    return screen(feed) === '1 2*';
  }),
  check('Posts of that kind already on the phone are not shown', async (create) => {
    const { feed } = await opened(create, 2);
    take(feed, 2);
    feed.hide(2);
    return take(feed, 2) === '3 5';
  }),
  check('A page that was already on its way is checked too', async (create) => {
    const { s, feed } = await opened(create);
    take(feed, 2);
    const late = feed.load();
    await tick();
    feed.hide(2);
    s.deliver();
    await late;
    return take(feed, 2) === '3 5';
  }),
  check('No post is skipped after one kind is turned off', async (create) => {
    const { s, feed } = await opened(create);
    take(feed, 2);
    feed.hide(2);
    await load1(s, feed);
    return take(feed, 4) === '3 5 7 9';
  }),
  check('Undo brings that kind back', async (create) => {
    const { s, feed } = await opened(create, 2);
    take(feed, 2);
    feed.hide(2);
    take(feed, 2);
    feed.undo(2);
    if (take(feed, 1) !== '4' || !screen(feed).startsWith('1 2 3 5 4')) return false;
    await load1(s, feed);
    take(feed, 1);
    await load1(s, feed);
    return take(feed, 3) === '7 8 9';
  }),
  check('Two calls to load at once ask the server once', async (create) => {
    const s = server();
    const feed = create(s);
    const both = [feed.load(), feed.load()];
    await tick();
    if (s.calls !== 1) return false;
    s.deliver();
    await Promise.all(both);
    return take(feed, 4) === '1 2 3 ';
  }),
];
