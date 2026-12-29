export default [
  {
    id: 'exact',
    name: "Adds to the cent",
    async run(t) {
      const { total } = window.answer;
      t.equal(total([{ price: 0.1, quantity: 3 }]), 0.3, 'three at 0.10');
      t.equal(total([{ price: 19.99, quantity: 3 }, { price: 0.02, quantity: 1 }]), 59.99, 'two lines');
    },
  },
  {
    id: 'half',
    name: "Rounds a half cent up",
    async run(t) {
      const { total } = window.answer;
      t.equal(total([{ price: 10.05, quantity: 1 }], 10), 9.05, '10% off 10.05');
      t.equal(total([{ price: 0.45, quantity: 1 }], 30), 0.32, '30% off 0.45');
      t.equal(total([{ price: 1.25, quantity: 1 }], 64.4), 0.45, '64.4% off 1.25');
      t.equal(total([{ price: 0.05, quantity: 1 }, { price: 0.05, quantity: 1 }], 10), 0.09, 'two lines, rounded once');
    },
  },
];
