export const load = (code) => new Function(`${code}\nreturn createCheckout;`)();

// Each payment sent takes the next fault in the plan.
function world(...plan) {
  const server = new Map();
  const saved = new Map();
  let release;
  const held = new Promise((done) => { release = done; });
  const silent = () => { throw new Error('no reply'); };
  const w = {
    charges: [],
    offline: false,
    release: () => release(),
    store: { get: (k) => saved.get(k) ?? null, set: (k, v) => saved.set(k, v) },
    api: {
      async charge(id, order) {
        const fault = plan.shift();
        await null;
        if (fault === 'held') await held;
        if (w.offline || fault === 'lost-request') silent();
        if (!server.has(id)) {
          const status = fault?.startsWith('declined') ? 'declined' : fault === 'slow' ? 'processing' : 'paid';
          server.set(id, status);
          if (status !== 'declined') w.charges.push(order);
        }
        if (fault === 'lost-reply' || fault === 'declined-lost') silent();
        return server.get(id);
      },
      async check(id) {
        await null;
        if (w.offline) silent();
        return server.get(id) ?? 'unknown';
      },
    },
  };
  return w;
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

const took = (w, ...orders) => w.charges.join() === orders.join();

export const checks = [
  check('Says paid when the payment goes through, and charges each order once', async (create) => {
    const w = world();
    const app = create(w);
    return (await app.pay('t1')) === 'paid' && (await app.pay('t2')) === 'paid' && took(w, 't1', 't2');
  }),
  check('Does not call silence a failure', async (create) => {
    for (const fault of ['lost-reply', 'lost-request']) {
      if ((await create(world(fault)).pay('t1')) !== 'checking') return false;
    }
    const w = world('lost-reply');
    await create(w).pay('t1');
    w.offline = true;
    if ((await create(w).resume('t1')) !== 'checking') return false;
    if ((await create(w).pay('t1')) !== 'checking') return false;
    w.offline = false;
    return (await create(w).resume('t1')) === 'paid' && took(w, 't1');
  }),
  check('Takes the money once, however often the button is tapped', async (create) => {
    const later = world('lost-reply');
    const app = create(later);
    await app.pay('t1');
    if ((await app.pay('t1')) !== 'paid') return false;
    await app.pay('t1');
    const quick = world();
    const one = create(quick);
    await Promise.all([one.pay('t1'), one.pay('t1')]);
    const tabs = world();
    await Promise.all([create(tabs).pay('t1'), create(tabs).pay('t1')]);
    const slow = world('slow');
    const waiting = create(slow);
    await waiting.pay('t1');
    await waiting.pay('t1');
    return [later, quick, tabs, slow].every((w) => took(w, 't1'));
  }),
  check('Lets the buyer try again after the bank says no', async (create) => {
    const w = world('declined');
    const app = create(w);
    return (await app.pay('t1')) === 'failed' && (await app.pay('t1')) === 'paid' && took(w, 't1');
  }),
  check('Finds out what happened after a restart, without paying again', async (create) => {
    for (const [fault, says, taken] of [['lost-reply', 'paid', ['t1']], ['lost-request', 'ready', []], ['declined-lost', 'failed', []]]) {
      const w = world(fault);
      await create(w).pay('t1');
      const app = create(w);
      if ((await app.resume('t1')) !== says || !took(w, ...taken)) return false;
      if (says === 'failed' && (await app.pay('t1')) !== 'paid') return false;
    }
    const fresh = world();
    return (await create(fresh).resume('t1')) === 'ready' && took(fresh);
  }),
  check('Keeps the id while a request may still be on its way', async (create) => {
    const w = world('held');
    const first = create(w).pay('t1');
    const reopened = create(w);
    await reopened.resume('t1');
    await reopened.pay('t1');
    w.release();
    await first;
    return took(w, 't1');
  }),
  check('Does not say paid or failed while the bank is still deciding', async (create) => {
    const w = world('slow');
    const app = create(w);
    return (await app.pay('t1')) === 'checking' && (await create(w).resume('t1')) === 'checking';
  }),
];
