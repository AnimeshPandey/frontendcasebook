export default [
  {
    id: "one",
    name: "A single deposit adds up",
    async run(t) {
      const sleep = (ms, value) => new Promise((done) => setTimeout(done, ms, value));
      const watch = (promise) => {
        const state = { done: false };
        promise.then((value) => Object.assign(state, { done: true, value }), (error) => Object.assign(state, { done: true, error }));
        return state;
      };
      const { makeAccount } = window.answer;
      let saved = 100;
      const account = makeAccount({ read: () => sleep(10, saved), write: (value) => sleep(10).then(() => { saved = value; }) });
      const state = watch(account.deposit(50));
      await t.tick(0);
      await t.tick(50);
      t.equal([state.value, saved], [150, 150], 'returned, saved');
    },
  },
  {
    id: "two",
    name: "Two at once both count",
    async run(t) {
      const sleep = (ms, value) => new Promise((done) => setTimeout(done, ms, value));
      const watch = (promise) => {
        const state = { done: false };
        promise.then((value) => Object.assign(state, { done: true, value }), (error) => Object.assign(state, { done: true, error }));
        return state;
      };
      const { makeAccount } = window.answer;
      let saved = 100;
      const account = makeAccount({ read: () => sleep(10, saved), write: (value) => sleep(10).then(() => { saved = value; }) });
      const first = watch(account.deposit(50));
      const second = watch(account.deposit(25));
      await t.tick(0);
      await t.tick(100);
      t.equal([first.value, second.value, saved], [150, 175, 175], 'first, second, saved');
    },
  },
  {
    id: "after",
    name: "A failed write does not block the next",
    async run(t) {
      const sleep = (ms, value) => new Promise((done) => setTimeout(done, ms, value));
      const watch = (promise) => {
        const state = { done: false };
        promise.then((value) => Object.assign(state, { done: true, value }), (error) => Object.assign(state, { done: true, error }));
        return state;
      };
      const { makeAccount } = window.answer;
      let saved = 100;
      let fail = true;
      const account = makeAccount({ read: () => sleep(10, saved), write: (value) => sleep(10).then(() => { if (fail) { fail = false; throw new Error('disk'); } saved = value; }) });
      const first = watch(account.deposit(50));
      const second = watch(account.deposit(25));
      await t.tick(0);
      await t.tick(100);
      t.equal([first.error?.message, second.value, saved], ['disk', 125, 125], 'first, second, saved');
    },
  },
];
