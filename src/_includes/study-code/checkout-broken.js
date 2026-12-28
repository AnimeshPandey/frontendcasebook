// api.charge(id, order) and api.check(id) resolve to 'paid', 'declined' or
// 'processing'; check can also say 'unknown'. Both throw when no reply comes.
// store.get(key) and store.set(key, value) survive a restart.
// pay and resume resolve to what the screen says:
// 'paid', 'failed', 'checking' or 'ready'.
function createCheckout({ api, store }) {
  return {
    async pay(order) {
      const id = crypto.randomUUID();
      try {
        const status = await api.charge(id, order);
        return status === 'paid' ? 'paid' : 'failed';
      } catch {
        return 'failed';
      }
    },
    async resume(order) {
      return 'ready';
    },
  };
}
