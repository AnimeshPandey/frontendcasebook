export const load = (code) => new Function(`${code}\nreturn createSuggest;`)();

const tick = () => new Promise((done) => setTimeout(done));
const rows = (query) => [`${query} one`, `${query} two`];

function box(create, { deaf = false } = {}) {
  const calls = [];
  const shown = [];
  const sent = [];
  const timers = new Set();
  const suggest = create(
    (query, signal) => new Promise((ok, no) => {
      // Like fetch, unless the server is deaf to being told to stop.
      if (!deaf) signal?.addEventListener('abort', () => no(new Error('aborted')), { once: true });
      calls.push({ query, reply: async () => { ok(rows(query)); await tick(); } });
    }),
    (list) => shown.push(list.join()),
    (value) => sent.push(value),
    (run) => {
      const timer = { run };
      timers.add(timer);
      return () => timers.delete(timer);
    },
  );
  const act = async (name, ...args) => { suggest[name](...args); await tick(); };
  const pause = async () => {
    for (const timer of [...timers]) {
      timers.delete(timer);
      timer.run();
    }
    await tick();
  };
  const type = async (value) => { await act('input', value); await pause(); };
  return { calls, shown, sent, act, pause, type, list: () => shown.at(-1) ?? '' };
}

const check = (name, body) => ({
  name,
  async passes(create) {
    try {
      return !!await body((server) => box(create, server));
    } catch {
      return false;
    }
  },
});

const is = (list, query) => list === rows(query).join();

export const checks = [
  check('One request after a pause, for what was typed', async (open) => {
    const b = open();
    for (const value of ['p', 'pe', 'pea']) await b.act('input', value);
    const early = b.calls.length;
    await b.pause();
    await b.calls[0]?.reply();
    return early === 0 && b.calls.length === 1 && b.calls[0].query === 'pea' && is(b.list(), 'pea');
  }),
  check('An old answer never replaces a newer one', async (open) => {
    const b = open({ deaf: true });
    await b.type('pe');
    await b.type('pea');
    await b.calls[1].reply();
    await b.calls[0].reply();
    const c = open({ deaf: true });
    await c.type('pe');
    await c.act('input', 'pea');
    await c.calls[0].reply();
    return is(b.list(), 'pea') && c.list() === '';
  }),
  check('The list is not emptied while the next answer loads', async (open) => {
    const b = open();
    await b.type('pe');
    await b.calls[0].reply();
    const before = b.shown.length;
    await b.type('pea');
    await b.type('pean');
    await b.act('input', 'peanu');
    const kept = b.shown.slice(before).every((list) => list !== '');
    await b.pause();
    await b.calls.at(-1).reply();
    return kept && is(b.list(), 'peanu');
  }),
  check('Enter is left alone while characters are being chosen', async (open) => {
    const b = open();
    await b.act('input', 'すし');
    await b.act('enter', true);
    const early = b.sent.length;
    await b.act('input', '寿司');
    await b.act('enter', false);
    return early === 0 && b.sent.join() === '寿司';
  }),
  check('The list holds still while a finger is on it', async (open) => {
    const b = open();
    await b.type('pe');
    await b.calls[0].reply();
    await b.act('hold');
    const before = b.shown.length;
    await b.type('pea');
    await b.calls[1].reply();
    await b.type('pean');
    await b.calls[2].reply();
    const still = b.shown.length === before;
    await b.act('release');
    const newest = is(b.list(), 'pean');
    await b.act('hold');
    await b.type('peanu');
    await b.calls[3].reply();
    await b.act('input', 'peanut');
    await b.act('release');
    await b.act('hold');
    await b.act('release');
    return still && newest && is(b.list(), 'pean');
  }),
  check('An emptied box shows nothing, and asks for nothing', async (open) => {
    const b = open({ deaf: true });
    await b.type('pe');
    await b.calls[0].reply();
    await b.type('pea');
    await b.type('');
    await b.calls[1].reply();
    const late = b.list() === '';
    await b.act('input', 'p');
    await b.act('input', '');
    await b.pause();
    const quiet = b.calls.length === 2;
    const c = open();
    await c.type('pe');
    await c.act('hold');
    await c.calls[0].reply();
    await c.act('input', '');
    await c.act('release');
    return late && quiet && c.list() === '';
  }),
];
