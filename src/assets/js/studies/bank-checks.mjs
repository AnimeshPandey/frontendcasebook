export const load = (code) => new Function(`${code}\nreturn createCheckout;`)();

const ORIGIN = 'https://cobble.example';

function open(create, { answer = 'succeeded', framed = false, session = true } = {}) {
  const seen = { screens: [], asked: [], told: [], left: 0 };
  const it = create({
    origin: ORIGIN,
    paymentId: 'pay_1',
    session: () => (session ? { user: 'kofi' } : null),
    framed: () => framed,
    leave: () => (seen.left += 1),
    show: (screen) => seen.screens.push(screen),
    tellParent: (data, origin) => seen.told.push(`${data} ${origin}`),
    status(id) {
      seen.asked.push(id);
      return answer === 'down' ? Promise.reject(new Error('down')) : Promise.resolve(answer);
    },
  });
  return { it, seen, last: () => seen.screens.at(-1) };
}

const check = (name, body) => ({
  name,
  async passes(create) {
    try {
      return !!(await body((options) => open(create, options)));
    } catch {
      return false;
    }
  },
});

export const checks = [
  check('A page restored by Back asks again and redraws', async (start) => {
    const a = start({ answer: 'requires_action' });
    await a.it.pay();
    await a.it.pageshow(true);
    const freed = a.seen.left === 1 && a.seen.screens.join() === 'waiting,basket' && a.seen.asked[0] === 'pay_1';
    const b = start({ answer: 'succeeded' });
    await b.it.pageshow(true);
    const c = start();
    await c.it.pageshow(false);
    return freed && b.last() === 'paid' && c.seen.screens.length === 0;
  }),
  check('Coming back shows what the server says, not success', async (start) => {
    for (const [answer, screen] of [['requires_payment_method', 'retry'], ['succeeded', 'paid']]) {
      const a = start({ answer });
      await a.it.returned({ id: 'pay_1', redirect_status: 'succeeded' });
      if (a.seen.screens.join() !== screen) return false;
    }
    return true;
  }),
  check('A payment still moving, or a server out of reach, is pending', async (start) => {
    for (const answer of ['processing', 'down']) {
      const a = start({ answer });
      await a.it.returned({ id: 'pay_1' });
      if (a.last() !== 'pending') return false;
    }
    return true;
  }),
  check('The payment is found from the address, with no session', async (start) => {
    const a = start({ session: false });
    await a.it.returned({ id: 'pay_9' });
    return a.seen.asked.join() === 'pay_9' && a.last() === 'paid';
  }),
  check('Inside a frame, the return page only tells its parent', async (start) => {
    const a = start({ framed: true, session: false });
    await a.it.returned({ id: 'pay_1' });
    return a.seen.told.join() === `3ds-done ${ORIGIN}` && a.seen.screens.length === 0;
  }),
  check('The parent acts only on its own page’s message', async (start) => {
    const a = start({ answer: 'requires_payment_method' });
    await a.it.message({ origin: 'https://elsewhere.example', data: '3ds-done' });
    await a.it.message({ origin: `${ORIGIN}.evil.test`, data: '3ds-done' });
    await a.it.message({ origin: ORIGIN, data: 'paid' });
    await a.it.message({ origin: ORIGIN, data: '3ds-done-x' });
    const ignored = a.seen.screens.length === 0;
    await a.it.message({ origin: ORIGIN, data: '3ds-done' });
    return ignored && a.seen.asked.join() === 'pay_1' && a.last() === 'retry';
  }),
];
