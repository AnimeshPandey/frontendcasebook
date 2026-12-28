export default [
  {
    id: 'rules',
    name: "Applies off, allow and unknown",
    async run(t) {
      const { isOn } = window.answer.createFlags({ a: { allow: ['u1'], percent: 0 }, b: { off: true, allow: ['u1'], percent: 100 }, c: { percent: 100 } });
      t.equal([isOn('a', 'u1'), isOn('a', 'u2'), isOn('b', 'u1'), isOn('c', 'u9'), isOn('nope', 'u1'), isOn('toString', 'u1')], [true, false, false, true, false, false], 'the answers');
    },
  },
  {
    id: 'stable',
    name: "Gives a steady share that only grows",
    async run(t) {
      const ids = Array.from({ length: 5000 }, (_, i) => `user-${i}`);
      const on = (percent) => { const { isOn } = window.answer.createFlags({ f: { percent } }); return ids.filter((id) => isOn('f', id)); };
      const ten = on(10);
      t.equal(on(10).join() === ten.join(), true, 'same again');
      t.ok(ten.length > 350 && ten.length < 650, 'about one in ten', { expected: '350 to 650', actual: String(ten.length) });
      const thirty = new Set(on(30));
      t.equal(ten.every((id) => thirty.has(id)), true, 'nobody dropped');
    },
  },
  {
    id: 'separate',
    name: "Picks different people for different flags",
    async run(t) {
      const { isOn } = window.answer.createFlags({ f: { percent: 50 }, g: { percent: 50 } });
      const ids = Array.from({ length: 1000 }, (_, i) => `user-${i}`);
      const differ = ids.filter((id) => isOn('f', id) !== isOn('g', id)).length;
      t.ok(differ > 300 && differ < 700, 'independent choices', { expected: '300 to 700 differ', actual: String(differ) });
      const rare = window.answer.createFlags({ f: { percent: 5 }, g: { percent: 5 } });
      let both = 0;
      for (let i = 0; i < 20000; i++) if (rare.isOn('f', `user-${i}`) && rare.isOn('g', `user-${i}`)) both++;
      t.ok(both > 5 && both < 200, 'some people get both rare flags', { expected: 'about 50', actual: String(both) });
    },
  },
];
