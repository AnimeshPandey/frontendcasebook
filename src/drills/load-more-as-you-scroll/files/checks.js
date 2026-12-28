export default [
  {
    id: 'pages',
    name: "Loads page after page, one at a time, and stops at the end",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      root.innerHTML = '<ul></ul><p role="status"></p><div></div>';
      const [list, status, sentinel] = root.children;
      let report, stopped = false;
      class Fake { constructor(cb) { report = cb; } observe() { stopped = false; } unobserve() { stopped = true; } disconnect() { stopped = true; } }
      const asked = [];
      window.answer.infinite({ list, sentinel, status, Observer: Fake, loadPage: (n) => { asked.push(n); return new Promise((done) => setTimeout(() => done(n < 3 ? [`${n}a`, `${n}b`] : []), 100)); } });
      const near = () => report([{ target: sentinel, isIntersecting: true }]);
      report([{ target: sentinel, isIntersecting: false }]);
      near(); near();
      t.equal([asked.join(), t.text(status)], ['1', 'Loading'], 'first request');
      await t.tick(200);
      near();
      await t.tick(200);
      t.equal(t.all('listitem', undefined, root).map((li) => t.text(li)), ['1a', '1b', '2a', '2b'], 'items');
      near();
      await t.tick(200);
      t.equal([t.text(status), stopped], ['No more items', true], 'the end');
    },
  },
  {
    id: 'retry',
    name: "Offers a retry for the same page",
    async run(t) {
      const root = document.createElement('div');
      document.body.append(root);
      root.innerHTML = '<ul></ul><p role="status"></p><div></div>';
      const [list, status, sentinel] = root.children;
      let report, calls = [];
      class Fake { constructor(cb) { report = cb; } observe() {} unobserve() {} disconnect() {} }
      window.answer.infinite({ list, sentinel, status, Observer: Fake, loadPage: async (n) => { calls.push(n); if (calls.length === 1) throw new Error('down'); return ['ok']; } });
      report([{ target: sentinel, isIntersecting: true }]);
      await t.tick(10);
      t.equal(t.text(status), 'Could not load', 'status');
      await t.click(t.get('button', 'Retry', root));
      await t.tick(10);
      t.equal([calls.join(), t.all('button', 'Retry', root).length, t.text(list)], ['1,1', 0, 'ok'], 'after retry');
    },
  },
];
