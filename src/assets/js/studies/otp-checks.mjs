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
  const input = async (value) => { code.input(value); await tick(); };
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
  check('A paste with a space or hyphen keeps all six', async (open) => {
    const a = open();
    await a.input('480 613');
    const b = open();
    await b.input('480-613');
    return sentOnly(a, '480613') && sentOnly(b, '480613') && a.shown() === '480613';
  }),
  check('A whole pasted message gives up its code', async (open) => {
    const a = open();
    await a.input('Your code for 30 Dec 2026 is 480613. It expires in 10 minutes.');
    const b = open();
    await b.input('Call 24/7. Parcela code: 917 204');
    const c = open();
    await c.input('Sent 30 12 2026 10 45. Code 480613.');
    return sentOnly(a, '480613') && sentOnly(b, '917204') && sentOnly(c, '480613');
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
    return sentOnly(f, '480613');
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
