export const load = (code) => new Function(`${code}\nreturn createResume;`)();

const HOUR = 3600000;

// A stand-in for one device: a clock, a connection and storage that outlives the app.
function device(create, { skew = 0 } = {}) {
  const d = { now: 0, online: true, sent: [], kept: null };
  d.env = {
    clock: () => 1000000000 + skew + d.now,
    async send(report) {
      if (!d.online) throw new Error('offline');
      d.sent.push({ ...report });
    },
    store: {
      get: () => d.kept && { ...d.kept },
      set: (v) => {
        d.kept = v && { ...v };
      },
    },
  };
  d.open = () => create(d.env);
  d.play = async (app, seconds, from = 0) => {
    for (let ms = 250; ms <= seconds * 1000; ms += 250) {
      d.now += 250;
      await app.onTimeUpdate(from + ms / 1000);
    }
  };
  return d;
}

const check = (name, body) => ({
  name,
  async passes(create) {
    try {
      return !!(await body((options) => device(create, options)));
    } catch {
      return false;
    }
  },
});

export const checks = [
  check('Playing saves every few seconds, not on every tick', async (make) => {
    const d = make();
    await d.play(d.open(), 150);
    return d.sent.length >= 3 && d.sent.length <= 31 && d.sent.at(-1).pos >= 90;
  }),
  check('Hiding the page saves the latest place at once', async (make) => {
    const d = make();
    const app = d.open();
    await d.play(app, 67);
    await app.onHidden();
    return d.sent.at(-1).pos === 67;
  }),
  check('A place saved with no signal is sent later, even after the app was closed', async (make) => {
    const d = make();
    d.online = false;
    const first = d.open();
    await d.play(first, 40);
    await first.onHidden();
    d.now += HOUR;
    d.online = true;
    await d.open().onOnline();
    return d.sent.at(-1).pos === 40;
  }),
  check('A report that arrives late does not replace newer watching', async (make) => {
    const d = make();
    const app = d.open();
    d.online = false;
    await d.play(app, 30);
    await app.onHidden();
    d.now += 8 * HOUR;
    d.online = true;
    await app.onOnline();
    const now = 5000000000;
    const held = { pos: 900, watchedAt: now - HOUR };
    return app.merge(held, d.sent.at(-1), now).pos === 900;
  }),
  check('A wrong clock on the device changes nothing', async (make) => {
    const d = make({ skew: 24 * HOUR });
    const app = d.open();
    await d.play(app, 20);
    await app.onHidden();
    const first = d.sent.at(-1);
    d.now += HOUR;
    await d.play(app, 20, 680);
    await app.onHidden();
    const now = 5000000000;
    const kept = app.merge({ pos: 500, watchedAt: now - HOUR }, first, now);
    const next = app.merge(kept, d.sent.at(-1), now + HOUR);
    return app.merge(null, first, now).pos === 20 && kept.pos === 20 && next.pos === 700;
  }),
  check('Watching an earlier part again is remembered', async (make) => {
    const d = make();
    const app = d.open();
    await d.play(app, 20, 100);
    await app.onHidden();
    const now = 5000000000;
    return app.merge({ pos: 4000, watchedAt: now - HOUR }, d.sent.at(-1), now).pos === 120;
  }),
];
