function createCheckout(shop) {
  const SCREEN = { requires_action: 'basket', requires_payment_method: 'retry', processing: 'pending', succeeded: 'paid' };

  async function check(id) {
    try {
      shop.show(SCREEN[await shop.status(id)] || 'pending');
    } catch {
      shop.show('pending');
    }
  }

  return {
    pay() {
      shop.show('waiting');
      shop.leave();
    },
    async pageshow(persisted) {
      if (persisted) await check(shop.paymentId);
    },
    async returned(query) {
      if (shop.framed()) return shop.tellParent('3ds-done', shop.origin);
      await check(query.id);
    },
    async message(event) {
      if (event.origin !== shop.origin || event.data !== '3ds-done') return;
      await check(shop.paymentId);
    },
  };
}
