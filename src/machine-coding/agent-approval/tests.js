const INVOICE = 'Send "March invoice" to pat@example.com';
const SMALL = 'Delete 3 old newsletters';
const BIG = 'Delete 48 newsletters, including unread ones';
const page = () => document.body.innerText;
// A name may go on to say what it approves, as in "Approve: send the invoice".
const buttons = (t, name) => t.all('button', new RegExp('^' + name + '\\b', 'i'))
  .filter((b) => !b.disabled && b.getAttribute('aria-disabled') !== 'true' && b.checkVisibility());
// The smallest box around an Approve button that also holds its Reject button.
const card = (t, button) => {
  let box = button;
  while (box.parentElement && box !== document.body && !t.all('button', /^reject\b/i, box).length) box = box.parentElement;
  return box.innerText;
};
const newest = async (t) => {
  for (let waited = 0; waited < 6000 && !buttons(t, 'Approve').length; waited += 100) await t.tick(100);
  const [button] = buttons(t, 'Approve').slice(-1);
  if (!button) t.fail('Looking for a button called Approve', 'on the page', 'not found');
  return card(t, button);
};
// The last enabled button of that name belongs to the newest step.
const press = async (t, name) => {
  for (let waited = 0; waited < 6000 && !buttons(t, name).length; waited += 100) await t.tick(100);
  const [button] = buttons(t, name).slice(-1);
  if (!button) t.fail(`Looking for a button called ${name}`, 'on the page', 'not found');
  await t.click(button);
};
const until = async (t, words) => { for (let waited = 0; waited < 8000 && !page().includes(words); waited += 100) await t.tick(100); };

export default [
  {
    id: 'shows', stage: 1,
    async run(t) {
      await until(t, INVOICE);
      t.ok(page().includes(INVOICE), 'the whole of the first step', { actual: page().slice(0, 200) });
      t.ok(buttons(t, 'Approve').length === 1 && buttons(t, 'Reject').length === 1, 'an Approve and a Reject button', { actual: `${buttons(t, 'Approve').length} and ${buttons(t, 'Reject').length}` });
      await press(t, 'Approve');
      await until(t, SMALL);
      // Long enough for the assistant to change the step, and for the news to arrive.
      await t.tick(6500);
      const now = await newest(t);
      t.ok(now.includes(BIG), 'the card says what the step will do now', { expected: BIG, actual: now.slice(0, 200) });
    },
  },
  {
    id: 'waits', stage: 1,
    async run(t) {
      await t.tick(8000);
      t.equal(t.requests('/run/decision').length, 0, 'decisions sent before you chose');
      t.equal(window.__server.done, [], 'things done');
    },
  },
  {
    id: 'reject', stage: 1,
    async run(t) {
      await press(t, 'Reject');
      await until(t, SMALL);
      t.equal(window.__server.done, [], 'things done');
      t.ok(page().includes(SMALL) || page().includes(BIG), 'the second step', { actual: page().slice(0, 300) });
    },
  },
  {
    id: 'once', stage: 1,
    async run(t) {
      await until(t, INVOICE);
      const [button] = buttons(t, 'Approve');
      await t.click(button);
      // A button that has gone cannot be pressed a second time.
      if (button.isConnected && button.checkVisibility()) await t.click(button);
      await t.tick(100);
      t.equal(t.requests('/run/decision').length, 1, 'decisions sent for two presses');
      await until(t, SMALL);
      await t.tick(1500);
      t.equal(buttons(t, 'Approve').length, 1, 'steps waiting for an answer');
    },
  },
  {
    id: 'seen', stage: 1,
    async run(t) {
      await press(t, 'Approve');
      await until(t, SMALL);
      // The assistant changes its mind, and the news has not arrived yet.
      window.__server.change();
      const read = await newest(t);
      await press(t, 'Approve');
      await t.tick(3000);
      for (const action of window.__server.done.slice(1)) t.ok(read.includes(action), 'what was done had been on screen', { expected: action, actual: 'something else was showing' });
      if (window.__server.done.length < 2) {
        t.ok(page().includes(BIG), 'the changed step, before asking again', { actual: page().slice(0, 300) });
        await press(t, 'Approve');
        await t.tick(3000);
      }
      t.equal(window.__server.done, [INVOICE, BIG], 'things done');
    },
  },
];
