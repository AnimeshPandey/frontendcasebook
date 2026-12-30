export default [
  {
    id: "fast",
    name: "A quick task returns its value",
    async run(t) {
      const sleep = (ms, value) => new Promise((done) => setTimeout(done, ms, value));
      const watch = (promise) => {
        const state = { done: false };
        promise.then((value) => Object.assign(state, { done: true, value }), (error) => Object.assign(state, { done: true, error }));
        return state;
      };
      const { withDeadline } = window.answer;
      const state = watch(withDeadline(() => sleep(20, 'done'), 100));
      await t.tick(0);
      await t.tick(30);
      t.equal([state.done, state.value], [true, 'done'], 'finished, value');
    },
  },
  {
    id: "slow",
    name: "A slow task rejects with a TimeoutError",
    async run(t) {
      const watch = (promise) => {
        const state = { done: false };
        promise.then((value) => Object.assign(state, { done: true, value }), (error) => Object.assign(state, { done: true, error }));
        return state;
      };
      const { withDeadline } = window.answer;
      const state = watch(withDeadline((signal) => new Promise((resolve, reject) => {
        setTimeout(resolve, 500);
        signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
      }), 100));
      await t.tick(0);
      await t.tick(99);
      t.equal(state.done, false, 'still waiting at 99ms');
      await t.tick(0);
      await t.tick(5);
      t.equal(state.error?.name, 'TimeoutError', 'the error name');
    },
  },
  {
    id: "told",
    name: "The slow task is told to stop",
    async run(t) {
      const watch = (promise) => {
        const state = { done: false };
        promise.then((value) => Object.assign(state, { done: true, value }), (error) => Object.assign(state, { done: true, error }));
        return state;
      };
      const { withDeadline } = window.answer;
      let signal;
      const state = watch(withDeadline((given) => { signal = given; return new Promise(() => {}); }, 50));
      await t.tick(0);
      await t.tick(60);
      t.equal([state.done, signal?.aborted], [true, true], 'rejected, signal aborted');
    },
  },
  {
    id: "clean",
    name: "Nothing fires after a quick task",
    async run(t) {
      const sleep = (ms, value) => new Promise((done) => setTimeout(done, ms, value));
      const watch = (promise) => {
        const state = { done: false };
        promise.then((value) => Object.assign(state, { done: true, value }), (error) => Object.assign(state, { done: true, error }));
        return state;
      };
      const { withDeadline } = window.answer;
      let signal;
      const state = watch(withDeadline((given) => { signal = given; return sleep(10, 'x'); }, 100));
      await t.tick(0);
      await t.tick(150);
      t.equal([state.value, signal.aborted], ['x', false], 'value, signal aborted');
    },
  },
  {
    id: "throws",
    name: "A task that throws at once rejects",
    async run(t) {
      const watch = (promise) => {
        const state = { done: false };
        promise.then((value) => Object.assign(state, { done: true, value }), (error) => Object.assign(state, { done: true, error }));
        return state;
      };
      const { withDeadline } = window.answer;
      let state;
      try {
        state = watch(withDeadline(() => { throw new Error('bad input'); }, 100));
      } catch (error) {
        t.ok(false, 'it threw instead of returning a rejected promise');
        return;
      }
      await t.tick(0);
      await t.tick(1);
      t.equal(state.error?.message, 'bad input', 'the error');
    },
  },
  {
    id: "fails",
    name: "A task that fails later rejects with its own error",
    async run(t) {
      const sleep = (ms, value) => new Promise((done) => setTimeout(done, ms, value));
      const watch = (promise) => {
        const state = { done: false };
        promise.then((value) => Object.assign(state, { done: true, value }), (error) => Object.assign(state, { done: true, error }));
        return state;
      };
      const { withDeadline } = window.answer;
      const state = watch(withDeadline(() => sleep(10).then(() => { throw new Error('server said no'); }), 100));
      await t.tick(0);
      await t.tick(20);
      t.equal([state.done, state.error?.message], [true, 'server said no'], 'finished, error');
    },
  },
  {
    id: "timer",
    name: "The timer is cleared, not only ignored",
    async run(t) {
      const watch = (promise) => {
        const state = { done: false };
        promise.then((value) => Object.assign(state, { done: true, value }), (error) => Object.assign(state, { done: true, error }));
        return state;
      };
      const { withDeadline } = window.answer;
      const { setTimeout: set, clearTimeout: clear } = globalThis;
      const pending = new Set();
      globalThis.setTimeout = (fn, ms, ...rest) => { const id = set((...args) => { pending.delete(id); fn(...args); }, ms, ...rest); pending.add(id); return id; };
      globalThis.clearTimeout = (id) => { pending.delete(id); clear(id); };
      try {
        const state = watch(withDeadline(() => Promise.resolve('x'), 100));
        await t.tick(0);
        await t.tick(1);
        t.equal([state.value, pending.size], ['x', 0], 'value, timers still waiting');
      } finally {
        globalThis.setTimeout = set;
        globalThis.clearTimeout = clear;
      }
    },
  },
];
