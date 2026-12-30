export function makeAccount(store) {
  let last = Promise.resolve();
  return {
    deposit(amount) {
      const run = last.then(async () => {
        const balance = await store.read();
        await store.write(balance + amount);
        return balance + amount;
      });
      last = run.catch(() => {});
      return run;
    },
  };
}
