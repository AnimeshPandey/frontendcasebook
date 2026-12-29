export const load = (code) => new Function(`${code}\nreturn createMap;`)();

const tick = () => new Promise((done) => setTimeout(done));

function map(create) {
  const calls = [];
  const drawn = [];
  const loader = create(
    (key, signal) => new Promise((ok, no) => {
      calls.push({
        key,
        signal,
        ok: async () => { ok(`tile ${key}`); await tick(); },
        no: async () => { no(new Error('offline')); await tick(); },
      });
    }),
    (key, tile, standIn = false) => drawn.push({ key, tile, standIn: !!standIn }),
  );
  const look = async (...keys) => { loader.look(keys); await tick(); };
  const asked = (key) => calls.filter((c) => c.key === key);
  const real = (key) => drawn.filter((d) => d.key === key && !d.standIn && d.tile === `tile ${key}`).length;
  return { calls, drawn, look, asked, real };
}

const check = (name, body) => ({
  name,
  async passes(create) {
    try {
      return !!await body(() => map(create));
    } catch {
      return false;
    }
  },
});

const [A, B, C] = ['14/2/4', '14/3/4', '14/4/4'];
const CHILD = '15/4/8';

export const checks = [
  check('Every tile on screen is asked for and drawn', async (open) => {
    const m = open();
    await m.look(A, B);
    await m.asked(A)[0].ok();
    await m.asked(B)[0].ok();
    return m.real(A) === 1 && m.real(B) === 1;
  }),
  check('A tile that is loading or kept is not asked for again', async (open) => {
    const m = open();
    await m.look(A);
    await m.look(A);
    const one = m.asked(A).length === 1;
    await m.asked(A)[0].ok();
    await m.look(A);
    return one && m.asked(A).length === 1 && m.real(A) === 2;
  }),
  check('A tile that left the screen is cancelled, and can be asked for later', async (open) => {
    const m = open();
    await m.look(A, B);
    await m.look(A, C);
    const cancelled = m.asked(B)[0].signal?.aborted === true && m.asked(A)[0].signal?.aborted === false;
    await m.look(B);
    return cancelled && m.asked(B).length === 2;
  }),
  check('A tile that left the screen is never drawn', async (open) => {
    const m = open();
    await m.look(A);
    await m.look(B);
    // A server that answers even after being told to stop.
    await m.asked(A)[0].ok();
    return m.real(A) === 0;
  }),
  check('A failed tile is asked for again, once', async (open) => {
    const m = open();
    await m.look(A);
    await m.asked(A)[0].no();
    await m.look(A);
    await m.look(A);
    const twice = m.asked(A).length === 2;
    await m.asked(A)[1].ok();
    return twice && m.real(A) === 1;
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
    return stretched && m.real(CHILD) === 2 && m.drawn.slice(before).every((d) => !d.standIn);
  }),
];
