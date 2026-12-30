function createCheckout(shop) {
  return {
    pay() {
      shop.show('waiting');
      shop.leave();
    },
    pageshow(persisted) {},
    returned(query) {
      shop.show(shop.session() ? 'paid' : 'basket');
    },
    message(event) {
      shop.show('paid');
    },
  };
}
