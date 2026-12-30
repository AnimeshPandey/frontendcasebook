export default [
  {
    id: "now",
    name: "The first question is asked at once",
    async run(t) {
      const watch = (promise) => {
        const state = { done: false };
        promise.then((value) => Object.assign(state, { done: true, value }), (error) => Object.assign(state, { done: true, error }));
        return state;
      };
      const { poll } = window.answer;
      let calls = 0;
      const state = watch(poll(async () => { calls++; return 'ready'; }, { every: 100, tries: 3 }));
      await t.tick(0);
      await t.tick(1);
      t.equal([calls, state.value], [1, 'ready'], 'requests, value');
    },
  },
  {
    id: "single",
    name: "Never two requests at once",
    async run(t) {
      const sleep = (ms, value) => new Promise((done) => setTimeout(done, ms, value));
      const watch = (promise) => {
        const state = { done: false };
        promise.then((value) => Object.assign(state, { done: true, value }), (error) => Object.assign(state, { done: true, error }));
        return state;
      };
      const { poll } = window.answer;
      let running = 0;
      let most = 0;
      let calls = 0;
      const state = watch(poll(async () => { most = Math.max(most, ++running); await sleep(250); running--; return ++calls === 3 ? 'ok' : undefined; }, { every: 100, tries: 10 }));
      await t.tick(0);
      await t.tick(1500);
      t.equal([most, calls, state.value], [1, 3, 'ok'], 'most at once, requests, value');
    },
  },
  {
    id: "gap",
    name: "Waits after each answer",
    async run(t) {
      const sleep = (ms, value) => new Promise((done) => setTimeout(done, ms, value));
      const watch = (promise) => {
        const state = { done: false };
        promise.then((value) => Object.assign(state, { done: true, value }), (error) => Object.assign(state, { done: true, error }));
        return state;
      };
      const { poll } = window.answer;
      let clock = 0;
      const at = [];
      const state = watch(poll(async () => { at.push(clock); await sleep(50); return at.length === 3 ? 'ok' : undefined; }, { every: 100, tries: 5 }));
      await t.tick(0);
      for (; clock < 700 && !state.done; clock++) await t.tick(1);
      const gaps = at.slice(1).map((time, i) => time - at[i]);
      t.ok(gaps.length === 2 && gaps.every((gap) => Math.abs(gap - 150) <= 2), `150ms from one request to the next (got ${gaps.join(', ')})`);
    },
  },
  {
    id: "end",
    name: "Gives up after the last try",
    async run(t) {
      const watch = (promise) => {
        const state = { done: false };
        promise.then((value) => Object.assign(state, { done: true, value }), (error) => Object.assign(state, { done: true, error }));
        return state;
      };
      const { poll } = window.answer;
      let calls = 0;
      const state = watch(poll(async () => { calls++; }, { every: 10, tries: 4 }));
      await t.tick(0);
      await t.tick(100);
      t.equal([state.done, Boolean(state.error), calls], [true, true, 4], 'finished, failed, requests');
    },
  },
  {
    id: "falsy",
    name: "Zero is an answer",
    async run(t) {
      const watch = (promise) => {
        const state = { done: false };
        promise.then((value) => Object.assign(state, { done: true, value }), (error) => Object.assign(state, { done: true, error }));
        return state;
      };
      const { poll } = window.answer;
      const state = watch(poll(async () => 0, { every: 10, tries: 3 }));
      await t.tick(0);
      await t.tick(20);
      t.equal([state.done, state.value], [true, 0], 'finished, value');
      const empty = watch(poll(async () => null, { every: 10, tries: 3 }));
      await t.tick(0);
      await t.tick(20);
      t.equal([empty.done, empty.value], [true, null], 'finished, value for null');
    },
  },
  {
    id: "error",
    name: "A failed request rejects",
    async run(t) {
      const watch = (promise) => {
        const state = { done: false };
        promise.then((value) => Object.assign(state, { done: true, value }), (error) => Object.assign(state, { done: true, error }));
        return state;
      };
      const { poll } = window.answer;
      let calls = 0;
      const state = watch(poll(async () => { calls++; throw new Error('500'); }, { every: 10, tries: 3 }));
      await t.tick(0);
      await t.tick(40);
      t.equal([state.error?.message, calls], ['500', 1], 'the error, requests');
    },
  },
];
