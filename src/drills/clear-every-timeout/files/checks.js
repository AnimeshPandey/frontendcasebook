export default [
  {
    id: 'all',
    name: "Cancels what is pending and passes arguments",
    async run(t) {
      const { watchTimeouts } = window.answer;
      const scope = { setTimeout: (f, ms, ...a) => setTimeout(f, ms, ...a), clearTimeout: (id) => clearTimeout(id) };
      const watch = watchTimeouts(scope);
      const seen = [];
      scope.setTimeout((x) => seen.push(x), 10, 'ran');
      scope.setTimeout(() => seen.push('late'), 100);
      await t.tick(50);
      t.equal([seen, watch.pending()], [['ran'], 1], 'before clearing');
      watch.clearAll();
      await t.tick(200);
      t.equal([seen, watch.pending()], [['ran'], 0], 'after clearing');
    },
  },
  {
    id: 'one',
    name: "Forgets a timeout cleared one at a time",
    async run(t) {
      const { watchTimeouts } = window.answer;
      const scope = { setTimeout: (f, ms) => setTimeout(f, ms), clearTimeout: (id) => clearTimeout(id) };
      const watch = watchTimeouts(scope);
      const id = scope.setTimeout(() => {}, 10);
      scope.clearTimeout(id);
      t.equal(watch.pending(), 0, 'pending');
    },
  },
  {
    id: 'restore',
    name: "Puts the originals back",
    async run(t) {
      const { watchTimeouts } = window.answer;
      const set = (f, ms) => setTimeout(f, ms);
      const clear = (id) => clearTimeout(id);
      const scope = { setTimeout: set, clearTimeout: clear };
      watchTimeouts(scope).restore();
      t.equal([scope.setTimeout === set, scope.clearTimeout === clear], [true, true], 'same functions');
    },
  },
];
