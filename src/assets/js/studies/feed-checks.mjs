export const load = (code) => new Function(`${code}\nreturn createFeed;`)();

const TOPICS = ['cooking', 'cricket', 'repairs', 'cricket', 'music', 'cricket', 'cooking', 'cricket', 'repairs', 'music', 'cooking', 'repairs'];
const tick = () => new Promise((done) => setTimeout(done));

// A server that answers only when told to, three posts at a time.
function server() {
  const off = new Set();
  const held = [];
  const all = TOPICS.map((topic, i) => ({ id: i + 1, topic }));
  return {
    off,
    calls: 0,
    signal(topic, wanted) {
      if (wanted) off.delete(topic);
      else off.add(topic);
    },
    page({ after, number } = {}) {
      this.calls += 1;
      const list = all.filter((p) => !off.has(p.topic));
      const items = number === undefined ? list.filter((p) => p.id > (after ?? 0)).slice(0, 3) : list.slice((number - 1) * 3, number * 3);
      return new Promise((done, failed) => held.push({ answer: () => done({ items: items.map((p) => ({ ...p })) }), failed }));
    },
    deliver() {
      for (const request of held.splice(0)) request.answer();
    },
    fail() {
      for (const request of held.splice(0)) request.failed(new Error('offline'));
    },
  };
}

// A load may join a request already on its way, so callers ask again when they need more.
async function load1(s, feed) {
  const done = feed.load();
  await tick();
  s.deliver();
  await done;
}

const take = (feed, n) => Array.from({ length: n }, () => feed.next()?.id ?? null).join(' ');
const screen = (feed) => feed.screen().map((p) => `${p.id}${p.marked ? '*' : ''}`).join(' ');

// Every post shown so far, after scrolling to the end.
function everything(feed) {
  for (let i = 0; i < TOPICS.length && feed.next(); i += 1);
  return feed.screen().map((p) => p.id).sort((a, b) => a - b).join(' ');
}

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
  check('Posts of a marked kind already on the phone are not shown', async (create) => {
    const { feed } = await opened(create, 4);
    take(feed, 2);
    feed.hide(2);
    if (take(feed, 2) !== '3 5') return false;
    feed.hide(5);
    return take(feed, 3) === '7 9 11';
  }),
  check('A page already on its way is checked, not thrown away', async (create) => {
    const { s, feed } = await opened(create);
    take(feed, 2);
    const late = feed.load();
    await tick();
    feed.hide(2);
    s.deliver();
    await late;
    if (take(feed, 2) !== '3 5') return false;
    feed.undo(2);
    const seen = everything(feed).split(' ');
    return seen.includes('4') && seen.includes('6');
  }),
  check('The server is told, and no other post is skipped', async (create) => {
    const { s, feed } = await opened(create);
    take(feed, 2);
    feed.hide(2);
    if (!s.off.has('cricket')) return false;
    await load1(s, feed);
    await load1(s, feed);
    return take(feed, 4) === '3 5 7 9';
  }),
  check('Undo takes back one mark, then brings the kind back', async (create) => {
    const { s, feed } = await opened(create, 4);
    take(feed, 4);
    feed.hide(2);
    feed.hide(4);
    if (screen(feed) !== '1 2* 3 4*' || take(feed, 1) !== '5') return false;
    feed.undo(2);
    if (!s.off.has('cricket') || take(feed, 1) !== '7') return false;
    feed.undo(4);
    return everything(feed) === TOPICS.map((_, i) => i + 1).join(' ') && !s.off.size;
  }),
  check('Two loads ask once, and a failed load can be tried again', async (create) => {
    const s = server();
    const feed = create(s);
    const both = [feed.load(), feed.load()];
    await tick();
    if (s.calls !== 1) return false;
    s.deliver();
    await Promise.all(both);
    if (take(feed, 4) !== '1 2 3 ') return false;
    const again = feed.load();
    await tick();
    s.fail();
    await again?.catch(() => {});
    await load1(s, feed);
    return take(feed, 3) === '4 5 6';
  }),
];
