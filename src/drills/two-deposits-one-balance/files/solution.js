export function makeAccount(store) {
  return {
    async deposit(amount) {
      const balance = await store.read();
      await store.write(balance + amount);
      return balance + amount;
    },
  };
}
