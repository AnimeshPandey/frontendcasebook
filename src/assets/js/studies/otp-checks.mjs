export const load = (code) => new Function(`${code}\nreturn createCode;`)();

const tick = () => new Promise((done) => setTimeout(done));

function field(create) {
  const calls = [];
  let shown = '';
  const code = create(
    (value) => new Promise((ok, no) => {
      calls.push({ value, ok: async () => { ok(); await tick(); }, no: async () => { no(new Error('refused')); await tick(); } });
    }),
    (value) => { shown = String(value); },
  );
  // A real field already holds what was typed or pasted.
  const input = async (value) => { shown = value; code.input(value); await tick(); };
  const type = async (digits) => { for (let n = 1; n <= digits.length; n++) await input(digits.slice(0, n)); };
  return { calls, input, type, shown: () => shown };
}

const check = (name, body) => ({
  name,
  async passes(create) {
    try {
      return !!await body(() => field(create));
    } catch {
      return false;
    }
  },
});

const sentOnly = (f, code) => f.calls.length === 1 && String(f.calls[0].value) === code;

export const checks = [
  check('Six typed digits are sent, and fewer are not', async (open) => {
    const f = open();
    await f.type('48061');
    const early = f.calls.length;
    await f.input('480613');
    return early === 0 && sentOnly(f, '480613') && f.shown() === '480613';
  }),
  check('A space or hyphen is tidied away, and all six are kept', async (open) => {
    const a = open();
    await a.input('480 613');
    const b = open();
    await b.input('480-613');
    const c = open();
    await c.input('48-0');
    return sentOnly(a, '480613') && sentOnly(b, '480613') && a.shown() === '480613' && c.shown() === '480' && c.calls.length === 0;
  }),
  check('A whole pasted message gives up its code, or nothing', async (open) => {
    const sends = async (message) => {
      const f = open();
      await f.input(message);
      return f.calls.map((c) => c.value).join();
    };
    return await sends('Your code for 30 Dec 2026 is 480613. It expires in 10 minutes.') === '480613'
      && await sends('Help: 07700 900123. Parcela code: 917 204') === '917204'
      && await sends('Ref 20261230999. 480613 opens the door.') === '480613'
      && await sends('Your parcel arrived 30-12-2026. Ref 9') === '';
  }),
  check('A leading zero survives, as text', async (open) => {
    const f = open();
    await f.input('012345');
    return f.calls.length === 1 && f.calls[0].value === '012345' && f.shown() === '012345';
  }),
  check('The same code is never sent twice', async (open) => {
    const f = open();
    await f.input('480613');
    await f.input('480613');
    await f.calls[0].ok();
    await f.input('480613');
    const g = open();
    for (const code of ['111111', '222222']) {
      await g.input(code);
      await g.calls.at(-1)?.no();
    }
    await g.input('111111');
    return sentOnly(f, '480613') && g.calls.length === 2;
  }),
  check('A refused code stays put, and a new one is sent', async (open) => {
    const f = open();
    await f.input('111111');
    await f.calls[0].no();
    const stays = f.shown() === '111111';
    await f.input('480613');
    return stays && f.calls.length === 2 && String(f.calls[1].value) === '480613';
  }),
];
