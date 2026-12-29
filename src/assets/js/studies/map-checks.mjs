export const load = (code) => new Function(`${code}\nreturn createMap;`)();

const tick = () => new Promise((done) => setTimeout(done));

function map(create, { deaf = false } = {}) {
  const calls = [];
  const drawn = [];
  const loader = create(
    (key, signal) => new Promise((ok, no) => {
      // Like fetch, unless the server is deaf to being told to stop.
      if (!deaf) signal?.addEventListener('abort', () => no(new Error('aborted')), { once: true });
      calls.push({
        key,
        signal,
        ok: async () => { ok(`tile ${key}`); await tick(); },
        no: async () => { no(new Error('offline')); await tick(); },
      });
    }),
    (key, tile, standIn = false) => drawn.push({ key, tile, standIn: !!standIn }),
  );
  const press = (...keys) => loader.look(keys);
  const look = async (...keys) => { press(...keys); await tick(); };
  const asked = (key) => calls.filter((c) => c.key === key);
  const real = (key) => drawn.filter((d) => d.key === key && !d.standIn && d.tile === `tile ${key}`).length;
  return { calls, drawn, press, look, asked, real };
}

const check = (name, body) => ({
  name,
  async passes(create) {
    try {
      return !!await body((server) => map(create, server));
    } catch {
      return false;
    }
  },
});

const [A, B, C] = ['14/2/4', '14/3/4', '14/4/4'];
const CHILD = '15/5/9';

export const checks = [
  check('Every tile on screen is asked for and drawn', async (open) => {
    const m = open();
    await m.look(A, B);
    await m.asked(A)[0].ok();
    await m.asked(B)[0].ok();
    return m.real(A) > 0 && m.real(B) > 0;
  }),
  check('A tile that is loading or kept is not asked for again', async (open) => {
    const m = open();
    await m.look(A);
    await m.look(A);
    const one = m.asked(A).length === 1;
    await m.asked(A)[0].ok();
    await m.look(B);
    const before = m.real(A);
    await m.look(A);
    return one && m.asked(A).length === 1 && m.real(A) > before;
  }),
  check('A tile that left the screen is cancelled, and can be asked for later', async (open) => {
    const m = open();
    await m.look(A, B);
    await m.look(A, C);
    const cancelled = m.asked(B)[0].signal?.aborted === true && m.asked(A)[0].signal?.aborted === false;
    await m.look(B);
    // Away and back before the cancelled request has settled.
    const quick = open();
    await quick.look(A);
    quick.press(B);
    await quick.look(A);
    await quick.look(A);
    return cancelled && m.asked(B).length === 2 && quick.asked(A).length === 2;
  }),
  check('A tile that left the screen is never drawn', async (open) => {
    const late = open({ deaf: true });
    await late.look(A);
    await late.look(B);
    await late.asked(A)[0].ok();
    const kept = open();
    await kept.look(A);
    await kept.asked(A)[0].ok();
    await kept.look(B);
    const before = kept.drawn.length;
    await kept.look(B);
    return late.real(A) === 0 && kept.drawn.slice(before).every((d) => d.key !== A);
  }),
  check('A failed tile is asked for again, on the next look and once', async (open) => {
    const m = open();
    await m.look(A);
    await m.asked(A)[0].no();
    const waited = m.asked(A).length === 1;
    await m.look(A);
    await m.look(A);
    const twice = m.asked(A).length === 2;
    await m.asked(A)[1].ok();
    return waited && twice && m.real(A) > 0;
  }),
  check('The parent is stretched while a closer tile loads', async (open) => {
    const m = open();
    await m.look(A);
    await m.asked(A)[0].ok();
    await m.look(CHILD);
    const stretched = m.drawn.some((d) => d.key === CHILD && d.standIn && d.tile === `tile ${A}`);
    await m.asked(CHILD)[0].ok();
    const before = m.drawn.length;
    await m.look(CHILD);
    const later = m.drawn.slice(before);
    return stretched && later.length > 0 && later.every((d) => !d.standIn);
  }),
];
