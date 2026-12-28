export const load = (code) => new Function(`${code}\nreturn createFeed;`)();

// A stand-in server and page: a list that can gain and lose posts, and storage that outlives the feed.
function world(create) {
  const w = { server: Array.from({ length: 400 }, (_, i) => 1000 - i), fetches: 0, gate: null, fail: false };
  let kept = null;
  const env = {
    async fetch({ after = null, offset = 0 } = {}) {
      w.fetches += 1;
      if (w.gate) await w.gate;
      if (w.fail) throw new Error('offline');
      const list = after === null ? w.server.slice(offset) : w.server.filter((id) => id < after);
      return list.slice(0, 10);
    },
    store: {
      get: () => structuredClone(kept),
      set: (value) => {
        kept = structuredClone(value);
      },
    },
  };
  w.open = async () => {
    const app = create(env);
    await app.open();
    return app;
  };
  w.publish = (app) => {
    const ids = [5, 4, 3, 2, 1].map((n) => w.server[0] + n);
    w.server.unshift(...ids);
    app?.arrived([...ids]);
    return ids;
  };
  return w;
}

const once = (ids) => new Set(ids).size === ids.length;
const same = (a, b) => a.length === b.length && a.every((id, i) => id === b[i]);

const settle = () => new Promise((resolve) => setTimeout(resolve));
const newestFirst = (ids) => ids.every((id, i) => !i || id < ids[i - 1]);

const check = (name, body) => ({
  name,
  async passes(create) {
    try {
      return !!(await body(() => world(create)));
    } catch {
      return false;
    }
  },
});

export const checks = [
  check('The next page carries on below the last post, whatever was added or removed', async (make) => {
    const w = make();
    const app = await w.open();
    w.publish();
    await app.more();
    app.scrolled(991);
    if (!once(app.view().rows) || !app.view().rows.includes(990)) return false;
    w.server = w.server.filter((id) => id > 995 || id < 988);
    await app.more();
    // Nothing between the old last post and the new page may be skipped.
    app.scrolled(986);
    const near = app.view().rows;
    return once(near) && [985, 983].every((id) => near.includes(id));
  }),
  check('Only the rows near the screen are in the page', async (make) => {
    const w = make();
    const app = await w.open();
    for (let i = 0; i < 20; i += 1) await app.more();
    app.scrolled(900);
    const { rows, top } = app.view();
    return top === 900 && rows.length <= 40 && [901, 900, 899, 896].every((id) => rows.includes(id)) && once(rows);
  }),
  check('Coming back shows the saved feed even offline, then counts what was written meanwhile', async (make) => {
    const w = make();
    const first = await w.open();
    await first.more();
    first.scrolled(985);
    w.publish(first);
    w.fail = true;
    const back = await w.open();
    await settle();
    w.fail = false;
    const { rows, top, pending } = back.view();
    if (top !== 985 || !rows.includes(985) || pending !== 5) return false;
    back.scrolled(1000);
    if (!back.view().rows.includes(999)) return false;
    await back.more();
    back.scrolled(981);
    if (!back.view().rows.includes(980)) return false;
    back.scrolled(985);
    w.publish();
    const again = await w.open();
    await settle();
    return again.view().top === 985 && again.view().pending === 10;
  }),
  check('New posts wait, and nothing on screen moves', async (make) => {
    const w = make();
    const app = await w.open();
    app.scrolled(995);
    const before = app.view();
    w.publish(app);
    const after = app.view();
    if (after.top !== 995 || !same(before.rows, after.rows) || after.pending !== 5) return false;
    app.arrived(w.server.slice(0, 5));
    if (app.view().pending !== 5) return false;
    w.publish(app);
    return app.view().pending === 10 && app.view().top === 995;
  }),
  check('Asking for the new posts goes to the newest, each post once', async (make) => {
    const w = make();
    const app = await w.open();
    app.scrolled(995);
    const ids = w.publish(app);
    await app.showNew();
    const { rows, top, pending } = app.view();
    if (top !== ids[0] || pending !== 0 || !newestFirst(rows) || !ids.every((id) => rows.includes(id))) return false;
    await app.showNew();
    await app.more();
    app.scrolled(991);
    return once(app.view().rows) && app.view().rows.includes(990);
  }),
  check('Asking for more twice loads one page, and a failed load can be tried again', async (make) => {
    const w = make();
    const app = await w.open();
    let release;
    w.gate = new Promise((resolve) => {
      release = resolve;
    });
    const before = w.fetches;
    const both = [app.more(), app.more()];
    release();
    await Promise.all(both);
    w.gate = null;
    if (w.fetches !== before + 1) return false;
    w.fail = true;
    await Promise.resolve(app.more()).catch(() => {});
    w.fail = false;
    await app.more();
    app.scrolled(981);
    const { rows } = app.view();
    return once(rows) && rows.includes(980) && rows.includes(976);
  }),
];
