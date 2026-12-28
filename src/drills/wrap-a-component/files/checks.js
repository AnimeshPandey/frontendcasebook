export default [
  {
    id: 'loading',
    name: "Shows loading, and keeps that prop to itself",
    async run(t) {
      const { withLoading } = window.answer;
      const Keys = (props) => Object.keys(props).join();
      const Wrapped = withLoading(Keys);
      t.equal([Wrapped({ loading: true, a: 1 }), Wrapped({ loading: false, a: 1 }), Wrapped({ b: 2 })], ['Loading', 'a', 'b'], 'the output');
    },
  },
  {
    id: 'defaults',
    name: "Fills only what is missing",
    async run(t) {
      const { withDefaults } = window.answer;
      const Price = ({ currency, value }) => `${currency} ${value}`;
      const Wrapped = withDefaults({ currency: 'INR', value: 0 })(Price);
      t.equal([Wrapped({}), Wrapped({ currency: 'EUR', value: 5 })], ['INR 0', 'EUR 5'], 'the output');
    },
  },
  {
    id: 'compose',
    name: "Composes with the first wrapper outside, and names the result",
    async run(t) {
      const { compose, withLoading, withDefaults } = window.answer;
      const order = [];
      const trace = (label) => (C) => (props) => { order.push(label); return C(props); };
      compose(trace('a'), trace('b'))(() => '')({});
      t.equal(order, ['a', 'b'], 'call order');
      function Price() { return ''; }
      t.equal(compose(withLoading, withDefaults({}))(Price).displayName, 'withLoading(withDefaults(Price))', 'the name');
    },
  },
];
