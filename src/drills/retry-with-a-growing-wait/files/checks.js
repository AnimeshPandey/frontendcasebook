export default [
  {
    id: "first",
    name: "Success needs one call and no wait",
    async run(t) {
      const watch = (promise) => {
        const state = { done: false };
        promise.then((value) => Object.assign(state, { done: true, value }), (error) => Object.assign(state, { done: true, error }));
        return state;
      };
      const { retry } = window.answer;
      let calls = 0;
      const state = watch(retry(async () => ++calls, { tries: 4, wait: 100 }));
      await t.tick(0);
      await t.tick(1);
      t.equal([state.done, state.value, calls], [true, 1, 1], 'finished, value, calls');
    },
  },
  {
    id: "waits",
    name: "Waits 100, then 200, then 400",
    async run(t) {
      const sleep = (ms, value) => new Promise((done) => setTimeout(done, ms, value));
      const watch = (promise) => {
        const state = { done: false };
        promise.then((value) => Object.assign(state, { done: true, value }), (error) => Object.assign(state, { done: true, error }));
        return state;
      };
      const { retry } = window.answer;
      let clock = 0;
      const at = [];
      const state = watch(retry(async () => { at.push(clock); await sleep(50); if (at.length < 4) throw new Error('busy'); return 'ok'; }, { tries: 5, wait: 100 }));
      await t.tick(0);
      for (; clock < 1200 && !state.done; clock++) await t.tick(1);
      const gaps = at.slice(1).map((time, i) => time - at[i] - 50);
      t.ok(gaps.length === 3 && gaps.every((gap, i) => Math.abs(gap - 100 * 2 ** i) <= 3), `waits of about 100, 200, 400 after each failure (got ${gaps.join(', ')})`);
      t.equal(state.value, 'ok', 'the value');
    },
  },
  {
    id: "last",
    name: "Gives up with the last error, without a final wait",
    async run(t) {
      const watch = (promise) => {
        const state = { done: false };
        promise.then((value) => Object.assign(state, { done: true, value }), (error) => Object.assign(state, { done: true, error }));
        return state;
      };
      const { retry } = window.answer;
      let calls = 0;
      const state = watch(retry(async () => { throw new Error(`fail ${++calls}`); }, { tries: 3, wait: 100 }));
      await t.tick(0);
      await t.tick(305);
      t.equal([state.done, state.error?.message, calls], [true, 'fail 3', 3], 'finished, error, calls');
    },
  },
  {
    id: "throws",
    name: "A task that throws at once is retried too",
    async run(t) {
      const watch = (promise) => {
        const state = { done: false };
        promise.then((value) => Object.assign(state, { done: true, value }), (error) => Object.assign(state, { done: true, error }));
        return state;
      };
      const { retry } = window.answer;
      let calls = 0;
      const state = watch(retry(() => { if (++calls < 2) throw new Error('early'); return Promise.resolve('ok'); }, { tries: 3, wait: 10 }));
      await t.tick(0);
      await t.tick(50);
      t.equal([state.value, calls], ['ok', 2], 'value, calls');
    },
  },
];
