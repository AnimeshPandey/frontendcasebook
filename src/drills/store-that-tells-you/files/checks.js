export default [
  {
    id: 'changes',
    name: "Announces changes and only changes",
    async run(t) {
      const store = window.answer.createStore();
      const seen = [];
      store.subscribe('n', (v, p) => seen.push([v, p].map(String).join(' from ')));
      store.set('n', 1); store.set('n', 1); store.set('n', NaN); store.set('n', NaN); store.delete('n'); store.delete('n');
      t.equal(seen, ['1 from undefined', 'NaN from 1', 'undefined from NaN'], 'what was heard');
      t.equal(store.get('n'), undefined, 'after delete');
      store.set('n', undefined);
      t.equal(seen.length, 3, 'setting undefined on a missing key');
    },
  },
  {
    id: 'stop',
    name: "Stops after unsubscribe, and keeps keys apart",
    async run(t) {
      const store = window.answer.createStore();
      let count = 0;
      const off = store.subscribe('a', () => count++);
      store.set('b', 1); store.set('a', 1); off(); off(); store.set('a', 2);
      t.equal([count, store.get('a'), store.get('b')], [1, 2, 1], 'count and values');
    },
  },
  {
    id: 'during',
    name: "Is not confused by changes to the listeners while telling them",
    async run(t) {
      const store = window.answer.createStore();
      const seen = [];
      const off = store.subscribe('a', () => { seen.push('one'); off(); store.subscribe('a', () => seen.push('late')); });
      store.subscribe('a', () => seen.push('two'));
      store.set('a', 1);
      t.equal(seen, ['one', 'two'], 'who heard');
    },
  },
];
