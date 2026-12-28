// api.charge(id, order) and api.check(id) resolve to 'paid', 'declined' or
// 'processing'; check can also say 'unknown'. Both throw when no reply comes.
// store.get(key) and store.set(key, value) survive a restart.
// pay and resume resolve to what the screen says:
// 'paid', 'failed', 'checking' or 'ready'.
function createCheckout({ api, store }) {
  const SCREEN = { paid: 'paid', declined: 'failed', unknown: 'ready' };

  async function answer(order, ask) {
    const sent = store.get(order);
    let status;
    try {
      status = await ask();
    } catch {
      return 'checking'; // silence is not no
    }
    // A refusal retires its own id only, never a newer one.
    if (status === 'declined' && store.get(order) === sent) store.set(order, null);
    return SCREEN[status] ?? 'checking';
  }

  return {
    pay(order) {
      const saved = store.get(order);
      const id = saved ?? crypto.randomUUID();
      if (!saved) store.set(order, id); // saved before sending
      return answer(order, async () => {
        // Ask before resending: servers forget old ids.
        const known = saved ? await api.check(id) : 'unknown';
        return known === 'unknown' ? api.charge(id, order) : known;
      });
    },
    async resume(order) {
      const id = store.get(order);
      return id ? answer(order, () => api.check(id)) : 'ready';
    },
  };
}
