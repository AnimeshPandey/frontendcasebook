const ask = (t) => t.click(t.get('button', 'Ask'));
const stop = (t) => t.click(t.get('button', 'Stop'));
const answer = () => document.querySelector('#answer').textContent.replace(/\s+/g, ' ').trim();
const WHOLE = 'Use a <dialog> element. Open it with showModal(), and focus moves inside it. Escape closes it & focus goes back.';

export default [
  {
    id: 'arrives', stage: 1,
    async run(t) {
      await ask(t);
      await t.tick(350);
      t.ok(answer().startsWith('Use a') && !answer().includes('Open it'), 'the first piece alone after 350 ms', { actual: answer() || 'nothing' });
      await t.tick(300);
      t.ok(answer().includes('showModal()') && !answer().includes('focus moves'), 'two pieces after 650 ms', { actual: answer() });
    },
  },
  {
    id: 'resumes', stage: 1,
    async run(t) {
      await ask(t);
      await t.tick(8000);
      t.ok(answer().endsWith('focus goes back.'), 'an answer that reaches its end', { actual: answer() });
      t.equal(answer().split('Open it').length - 1, 1, 'times the second piece is shown');
      t.equal(answer().split('focus moves').length - 1, 1, 'times the third piece is shown');
    },
  },
  {
    id: 'as-text', stage: 1,
    async run(t) {
      await ask(t);
      await t.tick(8000);
      t.equal(answer(), WHOLE, 'the answer');
      t.equal(document.querySelectorAll('#answer dialog').length, 0, 'elements made from the answer');
    },
  },
  {
    id: 'stops', stage: 1,
    async run(t) {
      await ask(t);
      await t.tick(450);
      await stop(t);
      const shown = answer();
      const asked = t.requests('/reply').length;
      await t.tick(8000);
      t.ok(shown.startsWith('Use a'), 'the first piece is still shown', { actual: shown || 'nothing' });
      t.equal(answer(), shown, 'the answer after stopping');
      t.equal(t.requests('/reply').length, asked, 'requests after stopping');
    },
  },
  {
    id: 'one-answer', stage: 1,
    async run(t) {
      await ask(t);
      await t.tick(50);
      await ask(t);
      await t.tick(8000);
      t.equal(answer().split('Use a').length - 1, 1, 'times the answer begins');
    },
  },
];
