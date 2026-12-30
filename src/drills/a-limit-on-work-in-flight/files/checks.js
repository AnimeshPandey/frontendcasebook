export default [
  {
    id: "order",
    name: "Results come back in task order",
    async run(t) {
      const sleep = (ms, value) => new Promise((done) => setTimeout(done, ms, value));
      const watch = (promise) => {
        const state = { done: false };
        promise.then((value) => Object.assign(state, { done: true, value }), (error) => Object.assign(state, { done: true, error }));
        return state;
      };
      const { runLimited } = window.answer;
      const state = watch(runLimited([() => sleep(30, 'a'), () => sleep(10, 'b'), () => sleep(20, 'c')], 2));
      await t.tick(0);
      await t.tick(100);
      t.equal([state.done, state.value], [true, ['a', 'b', 'c']], 'the results');
    },
  },
  {
    id: "limit",
    name: "No more than the limit run at once",
    async run(t) {
      const sleep = (ms, value) => new Promise((done) => setTimeout(done, ms, value));
      const watch = (promise) => {
        const state = { done: false };
        promise.then((value) => Object.assign(state, { done: true, value }), (error) => Object.assign(state, { done: true, error }));
        return state;
      };
      const { runLimited } = window.answer;
      let running = 0;
      let most = 0;
      const task = () => { most = Math.max(most, ++running); return sleep(10).then(() => { running--; }); };
      const state = watch(runLimited(Array.from({ length: 7 }, () => task), 3));
      await t.tick(0);
      await t.tick(100);
      t.equal([most, state.done], [3, true], 'most at once, finished');
    },
  },
  {
    id: "full",
    name: "A free place is filled at once",
    async run(t) {
      const sleep = (ms, value) => new Promise((done) => setTimeout(done, ms, value));
      const watch = (promise) => {
        const state = { done: false };
        promise.then((value) => Object.assign(state, { done: true, value }), (error) => Object.assign(state, { done: true, error }));
        return state;
      };
      const { runLimited } = window.answer;
      const started = [];
      const task = (name, ms) => () => { started.push(name); return sleep(ms); };
      const state = watch(runLimited([task('slow', 100), task('quick', 10), task('next', 10), task('last', 10)], 2));
      await t.tick(0);
      await t.tick(30);
      t.equal(started, ['slow', 'quick', 'next', 'last'], 'what had started after 30ms');
      await t.tick(0);
      await t.tick(100);
      t.ok(state.done, 'finished');
    },
  },
  {
    id: "fail",
    name: "A failure rejects, and starts nothing new",
    async run(t) {
      const sleep = (ms, value) => new Promise((done) => setTimeout(done, ms, value));
      const watch = (promise) => {
        const state = { done: false };
        promise.then((value) => Object.assign(state, { done: true, value }), (error) => Object.assign(state, { done: true, error }));
        return state;
      };
      const { runLimited } = window.answer;
      let started = 0;
      const ok = () => { started++; return sleep(20); };
      const bad = () => { started++; return sleep(10).then(() => { throw new Error('boom'); }); };
      const state = watch(runLimited([ok, bad, ok, ok, ok], 2));
      await t.tick(0);
      await t.tick(100);
      t.equal([state.error?.message, started], ['boom', 2], 'the error, tasks started');
    },
  },
  {
    id: "empty",
    name: "An empty list finishes",
    async run(t) {
      const watch = (promise) => {
        const state = { done: false };
        promise.then((value) => Object.assign(state, { done: true, value }), (error) => Object.assign(state, { done: true, error }));
        return state;
      };
      const { runLimited } = window.answer;
      const state = watch(runLimited([], 3));
      await t.tick(0);
      await t.tick(1);
      t.equal([state.done, state.value], [true, []], 'the results');
    },
  },
];
