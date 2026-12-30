const box = (t) => t.get('textbox', 'Note');
const said = () => document.querySelector('[role="status"]').textContent.trim();
// "Saved", "All changes saved" and the like, and not "Not saved" or "Saving".
const saved = () => /\bsaved\b/i.test(said()) && !/\b(not|never|yet)\b|n't/i.test(said());
// How long a page waits after typing is its own choice, so the tests wait well past any sensible one.
const settle = (t) => t.tick(5000);
const conflict = async (t) => {
  await t.type(box(t), 'budget: ask Sam');
  await settle(t);
};

export default [
  {
    id: 'pause', stage: 1,
    async run(t) {
      await t.type(box(t), 'hello', { gap: 100 });
      await settle(t);
      t.equal(t.requests('/note').length, 1, 'saves sent');
      t.equal(window.__server.text, 'hello', 'the note on the server');
    },
  },
  {
    id: 'in-order', stage: 1,
    async run(t) {
      await t.type(box(t), 'one');
      // Type the rest while the first save is on its way.
      for (let waited = 0; waited < 5000 && !t.requests('/note').length; waited += 100) await t.tick(100);
      await t.type(box(t), ' two');
      await settle(t);
      t.equal(window.__server.text, 'one two', 'the note on the server');
      t.equal(t.requests('/note').map((r) => r.body.version), [1, 2], 'the versions sent');
    },
  },
  {
    id: 'truthful', stage: 1,
    async run(t) {
      await t.type(box(t), 'one');
      await t.tick(100);
      t.ok(!saved(), 'no Saved before anything is stored', { actual: said() });
      await settle(t);
      t.ok(saved(), 'Saved once it is stored', { actual: said() || 'nothing' });
      await t.type(box(t), ' two');
      t.ok(!saved(), 'no Saved while there is unsaved text', { actual: said() });
    },
  },
  {
    id: 'keeps-mine', stage: 1,
    async run(t) {
      await conflict(t);
      t.equal(box(t).value, 'budget: ask Sam', 'the text in the box');
      t.ok(document.body.innerText.includes('Budget agreed for March.'), 'the colleague’s text is on the page');
      t.ok(!saved(), 'no claim that it was saved', { actual: said() });
    },
  },
  {
    id: 'no-overwrite', stage: 1,
    async run(t) {
      await conflict(t);
      await t.type(box(t), ' first');
      await settle(t);
      t.equal(window.__server.text, 'Budget agreed for March.', 'the note on the server before choosing');
      await t.click(t.get('button', 'Keep mine'));
      await settle(t);
      t.equal(window.__server.text, 'budget: ask Sam first', 'the note on the server after Keep mine');
    },
  },
];
