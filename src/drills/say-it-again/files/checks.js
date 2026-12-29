export default [
  {
    id: 'ready',
    name: "The region is there before the first message",
    async run(t) {
      const root = document.createElement('div'); document.body.append(root);
      window.answer.createAnnouncer(root);
      t.equal(t.get('status', undefined, root).textContent, '', 'the text at the start');
    },
  },
  {
    id: 'twice',
    name: "Says the same message twice",
    async run(t) {
      const root = document.createElement('div'); document.body.append(root);
      const announce = window.answer.createAnnouncer(root);
      // The pause lets the check see the region emptied before the timer fills it.
      announce('Copied'); await null; await t.tick(500);
      announce('Copied'); await null; await t.tick(500);
      t.equal(t.said(), ['Copied', 'Copied'], 'what was announced');
    },
  },
  {
    id: 'last',
    name: "Says only the last of two quick calls",
    async run(t) {
      const root = document.createElement('div'); document.body.append(root);
      const announce = window.answer.createAnnouncer(root);
      announce('3 results'); await null; await t.tick(10);
      announce('1 result'); await null; await t.tick(500);
      t.equal(t.said(), ['1 result'], 'what was announced');
    },
  },
];
