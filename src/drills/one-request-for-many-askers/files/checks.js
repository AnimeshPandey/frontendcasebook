export default [
  {
    id: "one",
    name: "Two callers, one request",
    async run(t) {
      const sleep = (ms, value) => new Promise((done) => setTimeout(done, ms, value));
      const watch = (promise) => {
        const state = { done: false };
        promise.then((value) => Object.assign(state, { done: true, value }), (error) => Object.assign(state, { done: true, error }));
        return state;
      };
      const { share } = window.answer;
      let calls = 0;
      const get = share((key) => { calls++; return sleep(20, `user ${key}`); });
      const a = watch(get(7));
      await t.tick(0);
      await t.tick(10);
      const b = watch(get(7));
      await t.tick(0);
      await t.tick(30);
      t.equal([calls, a.value, b.value], [1, 'user 7', 'user 7'], 'requests, first answer, second answer');
    },
  },
  {
    id: "keys",
    name: "Different keys load separately",
    async run(t) {
      const sleep = (ms, value) => new Promise((done) => setTimeout(done, ms, value));
      const watch = (promise) => {
        const state = { done: false };
        promise.then((value) => Object.assign(state, { done: true, value }), (error) => Object.assign(state, { done: true, error }));
        return state;
      };
      const { share } = window.answer;
      let calls = 0;
      const get = share((key) => { calls++; return sleep(20, key); });
      const a = watch(get('a'));
      const b = watch(get('b'));
      await t.tick(0);
      await t.tick(30);
      t.equal([calls, a.value, b.value], [2, 'a', 'b'], 'requests and answers');
    },
  },
  {
    id: "fresh",
    name: "A later call asks again",
    async run(t) {
      const sleep = (ms, value) => new Promise((done) => setTimeout(done, ms, value));
      const watch = (promise) => {
        const state = { done: false };
        promise.then((value) => Object.assign(state, { done: true, value }), (error) => Object.assign(state, { done: true, error }));
        return state;
      };
      const { share } = window.answer;
      let version = 0;
      const get = share(() => sleep(10, ++version));
      watch(get('k'));
      await t.tick(0);
      await t.tick(20);
      const later = watch(get('k'));
      await t.tick(0);
      await t.tick(20);
      t.equal(later.value, 2, 'the second answer');
    },
  },
  {
    id: "failed",
    name: "A failure is not remembered",
    async run(t) {
      const sleep = (ms, value) => new Promise((done) => setTimeout(done, ms, value));
      const watch = (promise) => {
        const state = { done: false };
        promise.then((value) => Object.assign(state, { done: true, value }), (error) => Object.assign(state, { done: true, error }));
        return state;
      };
      const { share } = window.answer;
      let calls = 0;
      const get = share(() => sleep(10).then(() => { if (++calls === 1) throw new Error('offline'); return 'back'; }));
      const first = watch(get('k'));
      const also = watch(get('k'));
      await t.tick(0);
      await t.tick(20);
      const retry = watch(get('k'));
      await t.tick(0);
      await t.tick(20);
      t.equal([first.error?.message, also.error?.message, retry.value], ['offline', 'offline', 'back'], 'first, second, the call after');
    },
  },
];
