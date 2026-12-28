// api.charge(id, order) and api.check(id) resolve to 'paid', 'declined' or
// 'processing'; check can also say 'unknown'. Both throw when no reply comes.
// store.get(key) and store.set(key, value) survive a restart.
// pay and resume resolve to what the screen says:
// 'paid', 'failed', 'checking' or 'ready'.
function createCheckout({ api, store }) {
  const SCREEN = { paid: 'paid', declined: 'failed', unknown: 'ready' };

  async function answer(order, ask) {
    let status;
    try {
      status = await ask();
    } catch {
      return 'checking'; // silence is not no
    }
    if (status === 'declined') store.set(order, null); // next try, new id
    return SCREEN[status] ?? 'checking';
  }

  return {
    pay(order) {
      let id = store.get(order);
      if (!id) {
        id = crypto.randomUUID();
        store.set(order, id); // saved before sending
      }
      return answer(order, () => api.charge(id, order));
    },
    async resume(order) {
      const id = store.get(order);
      return id ? answer(order, () => api.check(id)) : 'ready';
    },
  };
}
