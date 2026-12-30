export default [
  {
    id: "together",
    name: "Three lookups, one request",
    async run(t) {
      const watch = (promise) => {
        const state = { done: false };
        promise.then((value) => Object.assign(state, { done: true, value }), (error) => Object.assign(state, { done: true, error }));
        return state;
      };
      const { batch } = window.answer;
      const asked = [];
      const load = batch(async (ids) => { asked.push(ids); return new Map(ids.map((id) => [id, `name ${id}`])); });
      const got = [watch(load(1)), watch(load(2)), watch(load(3))];
      await t.tick(0);
      await t.tick(1);
      t.equal([asked.length, asked[0], got.map((s) => s.value)], [1, [1, 2, 3], ['name 1', 'name 2', 'name 3']], 'requests, ids, answers');
    },
  },
  {
    id: "unique",
    name: "The same id is sent once",
    async run(t) {
      const watch = (promise) => {
        const state = { done: false };
        promise.then((value) => Object.assign(state, { done: true, value }), (error) => Object.assign(state, { done: true, error }));
        return state;
      };
      const { batch } = window.answer;
      const asked = [];
      const load = batch(async (ids) => { asked.push(ids); return new Map(ids.map((id) => [id, id * 10])); });
      const got = [watch(load(4)), watch(load(4))];
      await t.tick(0);
      await t.tick(1);
      t.equal([asked, got.map((s) => s.value)], [[[4]], [40, 40]], 'requests and answers');
    },
  },
  {
    id: "later",
    name: "A later turn makes a new request",
    async run(t) {
      const watch = (promise) => {
        const state = { done: false };
        promise.then((value) => Object.assign(state, { done: true, value }), (error) => Object.assign(state, { done: true, error }));
        return state;
      };
      const { batch } = window.answer;
      const asked = [];
      const load = batch(async (ids) => { asked.push(ids); return new Map(ids.map((id) => [id, id])); });
      watch(load(1));
      await t.tick(0);
      await t.tick(5);
      const second = watch(load(1));
      await t.tick(0);
      await t.tick(5);
      t.equal([asked, second.value], [[[1], [1]], 1], 'requests and the second answer');
    },
  },
  {
    id: "missing",
    name: "A missing id fails alone",
    async run(t) {
      const watch = (promise) => {
        const state = { done: false };
        promise.then((value) => Object.assign(state, { done: true, value }), (error) => Object.assign(state, { done: true, error }));
        return state;
      };
      const { batch } = window.answer;
      const load = batch(async () => new Map([[1, 'one']]));
      const found = watch(load(1));
      const lost = watch(load(2));
      await t.tick(0);
      await t.tick(1);
      t.equal([found.value, Boolean(lost.error)], ['one', true], 'the found one, the lost one rejected');
    },
  },
  {
    id: "down",
    name: "A failed request fails every caller",
    async run(t) {
      const watch = (promise) => {
        const state = { done: false };
        promise.then((value) => Object.assign(state, { done: true, value }), (error) => Object.assign(state, { done: true, error }));
        return state;
      };
      const { batch } = window.answer;
      const load = batch(async () => { throw new Error('down'); });
      const got = [watch(load(1)), watch(load(2))];
      await t.tick(0);
      await t.tick(1);
      t.equal(got.map((s) => s.error?.message), ['down', 'down'], 'the errors');
    },
  },
  {
    id: "flight",
    name: "A call made while a request is out still gets sent",
    async run(t) {
      const sleep = (ms, value) => new Promise((done) => setTimeout(done, ms, value));
      const watch = (promise) => {
        const state = { done: false };
        promise.then((value) => Object.assign(state, { done: true, value }), (error) => Object.assign(state, { done: true, error }));
        return state;
      };
      const { batch } = window.answer;
      const asked = [];
      const load = batch((ids) => { asked.push(ids); return sleep(20, new Map(ids.map((id) => [id, id]))); });
      const first = watch(load(1));
      await t.tick(0);
      await t.tick(5);
      const second = watch(load(2));
      await t.tick(0);
      await t.tick(60);
      t.equal([asked, first.value, second.value], [[[1], [2]], 1, 2], 'requests and answers');
    },
  },
  {
    id: "zero",
    name: "Zero is a value, not a miss",
    async run(t) {
      const watch = (promise) => {
        const state = { done: false };
        promise.then((value) => Object.assign(state, { done: true, value }), (error) => Object.assign(state, { done: true, error }));
        return state;
      };
      const { batch } = window.answer;
      const load = batch(async () => new Map([[1, 0]]));
      const state = watch(load(1));
      await t.tick(0);
      await t.tick(1);
      t.equal([state.done, state.value], [true, 0], 'finished, value');
    },
  },
];
