export const load = (code) => new Function(`${code}\nreturn createCheckout;`)();

// Each payment sent takes the next fault in the plan; asking always works.
function world(...plan) {
  const server = new Map();
  const saved = new Map();
  const charges = [];
  const silent = () => { throw new Error('no reply'); };
  return {
    charges,
    store: { get: (k) => saved.get(k) ?? null, set: (k, v) => saved.set(k, v) },
    api: {
      async charge(id, order) {
        const fault = plan.shift();
        await null;
        if (fault === 'lost-request') silent();
        if (!server.has(id)) {
          const status = { declined: 'declined', slow: 'processing' }[fault] ?? 'paid';
          server.set(id, status);
          if (status !== 'declined') charges.push(order);
        }
        if (fault === 'lost-reply') silent();
        return server.get(id);
      },
      async check(id) {
        await null;
        return server.get(id) ?? 'unknown';
      },
    },
  };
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
  check('Says paid when the payment goes through, and takes the money once', async (create) => {
    const w = world();
    return (await create(w).pay('t1')) === 'paid' && w.charges.length === 1;
  }),
  check('Does not call a missing reply a failure', async (create) => {
    for (const fault of ['lost-reply', 'lost-request']) {
      if ((await create(world(fault)).pay('t1')) !== 'checking') return false;
    }
    return true;
  }),
  check('Takes the money once, however often the button is tapped', async (create) => {
    const later = world('lost-reply');
    const app = create(later);
    await app.pay('t1');
    const again = await app.pay('t1');
    const quick = world();
    const twice = create(quick);
    await Promise.all([twice.pay('t1'), twice.pay('t1')]);
    return again === 'paid' && later.charges.length === 1 && quick.charges.length === 1;
  }),
  check('Lets the buyer try again after the bank says no', async (create) => {
    const w = world('declined');
    const app = create(w);
    return (await app.pay('t1')) === 'failed' && (await app.pay('t1')) === 'paid' && w.charges.length === 1;
  }),
  check('Finds out what happened after a restart, without paying again', async (create) => {
    for (const [fault, says, taken] of [['lost-reply', 'paid', 1], ['lost-request', 'ready', 0]]) {
      const w = world(fault);
      await create(w).pay('t1');
      if ((await create(w).resume('t1')) !== says || w.charges.length !== taken) return false;
    }
    const fresh = world();
    return (await create(fresh).resume('t1')) === 'ready' && fresh.charges.length === 0;
  }),
  check('Does not say paid or failed while the bank is still deciding', async (create) => {
    const w = world('slow');
    const app = create(w);
    return (await app.pay('t1')) === 'checking' && (await create(w).resume('t1')) === 'checking';
  }),
];
