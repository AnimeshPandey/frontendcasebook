export default [
  {
    id: 'records',
    name: "Records names, arguments and results",
    async run(t) {
      const { listenTo } = window.answer;
      const source = { rate: 2, times(n) { return n * this.rate; } };
      const { watched, calls } = listenTo(source);
      t.equal([watched.times(4), watched.rate], [8, 2], 'results');
      t.equal(calls.map((c) => [c.name, c.args]), [['times', [4]]], 'calls');
    },
  },
  {
    id: 'private',
    name: "Works with private fields",
    async run(t) {
      const { listenTo } = window.answer;
      class Box { #items = []; add(x) { this.#items.push(x); return this.#items.length; } }
      const { watched, calls } = listenTo(new Box());
      t.equal([watched.add('a'), watched.add('b')], [1, 2], 'results');
      t.equal(calls.length, 2, 'how many calls');
      class Dial { #v = 0; set level(x) { this.#v = x; } get level() { return this.#v; } }
      const dial = listenTo(new Dial()).watched;
      dial.level = 3;
      t.equal(dial.level, 3, 'a setter');
    },
  },
  {
    id: 'untouched',
    name: "Leaves the target as it was",
    async run(t) {
      const { listenTo } = window.answer;
      const run = () => 1;
      const source = { run };
      listenTo(source).watched.run();
      t.equal(source.run === run, true, 'the method');
    },
  },
];
