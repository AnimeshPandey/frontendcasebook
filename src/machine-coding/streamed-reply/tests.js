const ask = (t) => t.click(t.get('button', 'Ask'));
const stop = (t) => t.click(t.get('button', 'Stop'));
const answer = () => document.querySelector('#answer').textContent.replace(/\s+/g, ' ').trim();
const WHOLE = 'Use a <dialog> element. Open it with showModal(), and focus moves inside it. Escape closes it & focus goes back. Write &lt; for a less than sign.';
// Long enough for the slow last piece and any sensible pause before a retry.
const settle = (t) => t.tick(15_000);
const sent = async (t, path) => { for (let waited = 0; waited < 10_000 && !t.requests(path).length; waited += 50) await t.tick(50); };

export default [
  {
    id: 'arrives', stage: 1,
    async run(t) {
      await ask(t);
      await t.tick(350);
      t.ok(answer().startsWith('Use a') && !answer().includes('Open it'), 'the first piece alone after 350 ms', { actual: answer() || 'nothing' });
      await t.tick(300);
      t.ok(answer().includes('showModal()') && !answer().includes('focus moves'), 'two pieces after 650 ms', { actual: answer() });
      await sent(t, '/reply?from=3');
      await t.tick(50);
      t.ok(answer().includes('focus moves'), 'three pieces while the last is still on its way', { actual: answer() });
    },
  },
  {
    id: 'resumes', stage: 1,
    async run(t) {
      await ask(t);
      await settle(t);
      t.ok(answer().endsWith('less than sign.'), 'an answer that reaches its end', { actual: answer() });
      t.equal(t.requests('/reply?from=0').length, 1, 'requests for the first piece');
      t.equal(answer().split('Open it').length - 1, 1, 'times the second piece is shown');
      t.equal(answer().split('focus moves').length - 1, 1, 'times the third piece is shown');
    },
  },
  {
    id: 'as-text', stage: 1,
    async run(t) {
      await ask(t);
      await settle(t);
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
      await settle(t);
      t.ok(shown.startsWith('Use a'), 'the first piece is still shown', { actual: shown || 'nothing' });
      t.equal(answer(), shown, 'the answer after stopping');
      t.equal(t.requests('/reply').length, asked, 'requests after stopping');
    },
  },
  {
    id: 'stops-waiting', stage: 1,
    async run(t) {
      await ask(t);
      await sent(t, '/reply?from=2');
      // The 503 has arrived by now, and the next try has not.
      await t.tick(350);
      await stop(t);
      const asked = t.requests('/reply').length;
      await settle(t);
      t.ok(asked >= 3, 'the third piece was asked for', { actual: asked });
      t.equal(t.requests('/reply').length, asked, 'requests after stopping');
    },
  },
  {
    id: 'one-answer', stage: 1,
    async run(t) {
      const button = t.get('button', 'Ask');
      await t.click(button);
      await t.tick(50);
      await t.click(button);
      await settle(t);
      t.equal(answer().split('Use a').length - 1, 1, 'times the answer begins');
    },
  },
];
