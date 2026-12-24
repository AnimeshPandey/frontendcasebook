// Cards are found as groups (or regions, or articles) inside "Waiting for you".
const PHONE = { width: 375 };
const MESSAGE = 'Send the cancellation email to the 214 passengers?';
const SUBJECT = 'Your 18:40 sailing is cancelled';
const NEW_SUBJECT = 'Your 18:40 sailing tonight is cancelled';
const BODY = [
  'We are sorry: the 18:40 sailing from Harbour Quay to Skerry Point is cancelled because of high wind.',
  'You do not need to do anything to get your money back. A full refund is on its way to the card you paid with.',
  'If you still want to travel tonight, the 20:10 sailing has seats, and your ticket is valid on it at no extra cost.',
  'Show this email at the desk.',
  'If you need a hotel or a taxi, call the harbour office on the number on your ticket and we will help.',
  'We will email you again if the 20:10 changes.',
  'Harbour Ferries',
].join(' ');
const CREW = 'crew@ferry.example';
const CLAIM = 'Approved by Dana Reid';
// Text from separate elements runs together, so \b cannot be trusted here.
const NO_UNDO = /(cannot|can ?not|can't|can’t)\s+(be\s+)?(undone|undo|reversed|taken back|recalled)|no undo|irreversible|not reversible/i;
const CHANGED = /\b(changed|removed|edited)\b|(Changed|Removed|Edited)\b/;
const LIVE = '[role=status],[role=alert],[role=log],output,[aria-live]:not([aria-live=off])';
const SECOND = [
  [/\bnote\b/i, 'the note', 'Add a note to the sailing'],
  [/\brefund/i, 'the refund', 'Refund £12,400.00 to 214 people'],
  [/harbour@|\b1 (person|people|address|recipient)\b/i, 'the email to the harbour office', 'Send an email to 1 person'],
];

const region = (t, name) => t.get('region', name);
const asks = (t) => region(t, 'Waiting for you');
const done = (t) => region(t, 'Done');
const talk = (t) => region(t, 'Agent');
const cards = (t) => ['group', 'region', 'article'].flatMap((role) => t.all(role, undefined, asks(t)));
const resumes = (t) => t.agent('resume');
const brief = (value) => (value === undefined ? 'nothing' : JSON.stringify(value, (key, v) => (key === 'to' && Array.isArray(v) ? `${v.length} addresses, starting ${v.slice(0, 2).join(', ')}` : v)).slice(0, 300));
const ownWords = (el) => {
  const copy = el.cloneNode(true);
  copy.querySelectorAll('button, input, textarea, select, [hidden], [aria-hidden=true]').forEach((x) => x.remove());
  return copy.textContent.replace(/\s+/g, ' ').trim();
};
const textOf = (node, skip) => (skip.includes(node) ? ' ' : node.nodeType === 3 ? node.data : [...node.childNodes].map((c) => textOf(c, skip)).join(''));
const without = (root, skip) => textOf(root, skip).replace(/\s+/g, ' ').trim();

function firstCard(t) {
  const [found] = cards(t);
  if (!found) t.fail('A card for the email in "Waiting for you"', 'a group named after what it does, such as "Send an email to 2,140 people"', 'no group at all');
  return t.look(found);
}

function card(t, [pattern, what, example]) {
  const all = cards(t);
  const found = all.find((el) => pattern.test(t.name(el)));
  if (!found) t.fail(`A card for ${what}`, `a group named like "${example}"`, all.map(t.name).join(' | ') || 'no groups at all');
  return t.look(found);
}

const controls = (t, el, word) => {
  const named = new RegExp(`^${word}\\b`);
  return [...t.all('button', named, el), ...t.all('radio', named, el)];
};
const chosen = (t, which, word) => controls(t, card(t, which), word).some((c) => c.getAttribute('aria-pressed') === 'true' || c.checked === true);
const [NOTE, REFUND, HARBOUR] = SECOND;

async function choose(t, which, word) {
  const el = card(t, which);
  const [control] = controls(t, el, word);
  if (!control) t.fail(`A ${word} choice on "${t.name(el)}"`, `a toggle button or radio named ${word}…`, 'none');
  await t.click(control);
}

async function run(t) {
  await t.click(t.get('button', /^Handle the 18:40 cancellation/));
  await t.tick(1500);
}

async function second(t) {
  await run(t);
  await t.click(t.get('button', /^Approve\b/, asks(t)));
  await t.tick(2500);
}

const edit = (t) => t.click(t.get('button', /^Edit\b/, firstCard(t)));
const subjectBox = (t) => t.get('textbox', /^Subject\b/, firstCard(t));

async function removeCrew(t) {
  const el = firstCard(t);
  const [button] = t.all('button', /^Remove\b.*crew@ferry\.example/, el);
  if (button) return t.click(button);
  const [box] = t.all('checkbox', /crew@ferry\.example/, el);
  if (box?.checked) return t.click(box);
  return t.fail(`A way to remove ${CREW} while editing`, `a button named "Remove ${CREW}", or a ticked checkbox named after it`, 'neither');
}

async function retitle(t) {
  const subject = subjectBox(t);
  await t.clear(subject);
  await t.type(subject, NEW_SUBJECT);
}

async function changeAll(t) {
  await edit(t);
  await removeCrew(t);
  await retitle(t);
}

async function decideAll(t) {
  await choose(t, HARBOUR, 'Approve');
  await choose(t, REFUND, 'Approve');
  await choose(t, NOTE, 'Approve');
  await t.click(t.get('button', /^Send decisions/));
  await t.tick(2000);
}

export default [
  {
    id: 'real-number', stage: 1, case: 'human-in-the-loop-deploy', ...PHONE,
    name: 'The card and its Approve button give the real number of people, 2,140',
    async run(t) {
      await run(t);
      const ask = firstCard(t);
      t.ok(t.name(ask).includes('2,140'), 'the name of the card', { expected: 'a name with 2,140 in it, such as "Send an email to 2,140 people"', actual: t.name(ask) || '(no name)' });
      const approve = t.get('button', /^Approve\b/, ask);
      t.ok(t.name(approve).includes('2,140'), 'the name of its Approve button', { expected: 'a name with 2,140 in it, such as "Approve sending to 2,140 people"', actual: t.name(approve) });
    },
  },
  {
    id: 'differs', stage: 1, ...PHONE,
    name: 'The card says, in its own words, that the agent said 214',
    async run(t) {
      await run(t);
      const own = t.text(firstCard(t)).split(MESSAGE).join(' ');
      t.ok(/(?<![\w@]|\d[,.])214(?![\w@]|[,.]\d)/.test(own), "the card's own words, leaving out the agent's message", { expected: 'something like "The agent said 214. It goes to 2,140."', actual: own.slice(0, 160) || '(nothing)' });
    },
  },
  {
    id: 'cannot-undo', stage: 1, case: 'undo-destructive-action', ...PHONE,
    name: 'The card says in words that sending cannot be undone',
    async run(t) {
      await run(t);
      const text = t.text(firstCard(t));
      t.ok(NO_UNDO.test(text), 'words on the card', { expected: 'words such as "Cannot be undone"', actual: text.slice(0, 160) || '(nothing)' });
    },
  },
  {
    id: 'decline', stage: 1, case: 'human-approval-gate-deploy', ...PHONE,
    name: 'Decline sends one answer that says no',
    async run(t) {
      await run(t);
      await t.click(t.get('button', /^Decline\b/, asks(t)));
      await t.tick(2500);
      const sent = resumes(t);
      t.equal(sent.length, 1, 'answers sent');
      t.equal(sent[0].body.length, 1, 'decisions in that answer');
      const [answer] = sent[0].body;
      t.equal(`${answer?.interruptId} ${answer?.status} approved: ${answer?.payload?.approved}`, 'i1 resolved approved: false', 'the answer: a no goes in the payload, with status "resolved"');
    },
  },
  {
    id: 'announced', stage: 1, case: 'aria-live-polite-errors', ...PHONE,
    name: 'A new card is announced, and focus does not move to it',
    async run(t) {
      await run(t);
      const heard = t.said();
      t.ok(heard.some((s) => s.includes('2,140')), 'what was announced', { expected: 'something like "Waiting for you: Send an email to 2,140 people"', actual: heard.join(' | ') || '(nothing)' });
      t.ok(!asks(t).contains(document.activeElement), 'where focus is', { expected: 'where it was, not in the card', actual: t.name(document.activeElement) || document.activeElement.localName });
    },
  },
  {
    id: 'as-seen', stage: 2, case: 'tool-call-panel-transparency', ...PHONE,
    name: 'What is sent is what is on screen: one address fewer, a new subject and the whole message',
    async run(t) {
      await run(t);
      await changeAll(t);
      await t.click(t.get('button', /^Approve\b/, firstCard(t)));
      await t.tick(2500);
      const edited = resumes(t)[0]?.body?.[0]?.payload?.editedArgs;
      t.equal(resumes(t).length, 1, 'answers sent');
      t.ok(Array.isArray(edited?.to) && edited.to.length === 2139 && !edited.to.includes(CREW), 'the addresses in editedArgs', { expected: `2,139 addresses, without ${CREW}`, actual: brief(edited?.to) });
      t.equal(edited?.subject, NEW_SUBJECT, 'the subject in editedArgs');
      t.ok(edited?.body === BODY, 'the message in editedArgs', { expected: 'the whole message, unchanged', actual: brief(edited?.body) });
    },
  },
  {
    id: 'no-edit', stage: 2, guard: true, ...PHONE,
    name: 'Approving without changes sends no edited version',
    async run(t) {
      await run(t);
      await t.click(t.get('button', /^Approve\b/, asks(t)));
      await t.tick(2500);
      t.equal(resumes(t).length, 1, 'answers sent');
      const payload = resumes(t)[0].body?.[0]?.payload;
      t.ok(payload?.approved === true && payload.editedArgs === undefined, 'the payload', { expected: '{ approved: true }, with no editedArgs', actual: brief(payload) });
    },
  },
  {
    id: 'says-changed', stage: 2, ...PHONE,
    name: 'A changed request says on the card that it was changed',
    async run(t) {
      await run(t);
      await edit(t);
      const before = ownWords(firstCard(t));
      await removeCrew(t);
      await retitle(t);
      const after = ownWords(firstCard(t));
      t.ok(!CHANGED.test(before), 'the card before any change', { expected: 'no word of a change yet', actual: before.match(CHANGED)?.[0] ?? '' });
      t.ok(CHANGED.test(after), 'the card after the changes, leaving out its buttons and fields', { expected: 'words such as "Changed by you: 1 address removed, new subject"', actual: after.slice(0, 160) });
    },
  },
  {
    id: 'put-back', stage: 2, ...PHONE,
    name: "Put back shows and sends the agent's version again",
    async run(t) {
      await run(t);
      await changeAll(t);
      await t.click(t.get('button', /^Put back\b/, firstCard(t)));
      const [field] = t.all('textbox', /^Subject\b/, firstCard(t));
      if (field) t.equal(field.value, SUBJECT, 'the subject field after Put back');
      await t.click(t.get('button', /^Approve\b/, firstCard(t)));
      await t.tick(2500);
      const payload = resumes(t)[0]?.body?.[0]?.payload;
      const edited = payload?.editedArgs;
      const same = !edited || (edited.to?.length === 2140 && edited.to[0] === CREW && edited.subject === SUBJECT && edited.body === BODY);
      t.ok(payload?.approved === true && same, 'what was sent', { expected: "approved, with no editedArgs or the agent's own version", actual: brief(payload) });
    },
  },
  {
    id: 'twice', stage: 3, case: 'idempotency-retry', ...PHONE,
    name: 'Pressing Approve twice, fast, sends one answer',
    async run(t) {
      await run(t);
      const first = t.get('button', /^Approve\b/, asks(t));
      await t.click(first);
      await t.click(t.all('button', /^Approve\b/, asks(t))[0] ?? first);
      await t.tick(2500);
      t.equal(resumes(t).length, 1, 'answers sent');
    },
  },
  {
    id: 'warns', stage: 3, ...PHONE,
    name: 'The time left is in words near the end, and announced at 30 seconds and at the end only',
    async run(t) {
      await run(t);
      firstCard(t);
      await t.tick(95000);
      const text = t.text(firstCard(t));
      t.ok(/(?<!\d)(2\d|30) seconds?\b/i.test(text), 'the card with about 24 seconds left', { expected: 'words such as "24 seconds left"', actual: text.slice(0, 200) });
      await t.tick(30000);
      const heard = t.said();
      t.ok(heard.some((s) => /\b30 seconds\b|half a minute/i.test(s)), 'an announcement at 30 seconds', { expected: 'something like "30 seconds left to decide"', actual: heard.join(' | ') || '(nothing)' });
      t.ok(heard.some((s) => /expired|ran out|no longer|too late|timed out/i.test(s)), 'an announcement when the time ran out', { expected: 'something like "Time ran out"', actual: heard.join(' | ') || '(nothing)' });
      t.ok(heard.length <= 5, 'announcements over two minutes', { expected: '5 or fewer', actual: `${heard.length}` });
    },
  },
  {
    id: 'expired', stage: 3, ...PHONE,
    name: 'After the time runs out it cannot be approved, and Ask again asks afresh',
    async run(t) {
      await run(t);
      await t.tick(121000);
      for (const approve of t.all('button', /^Approve\b/, asks(t))) await t.click(approve);
      await t.tick(1000);
      t.equal(resumes(t).length, 0, 'answers sent after the time ran out');
      await t.click(t.get('button', /^Ask again\b/));
      await t.tick(1500);
      t.equal(t.agent('start').length, 2, 'runs started, counting the first');
    },
  },
  {
    id: 'colleague', stage: 3, variant: 'colleague', ...PHONE,
    name: 'If a colleague decided first, it says who and when, and nothing looks done',
    async run(t) {
      await run(t);
      await t.tick(45000);
      await t.click(t.get('button', /^Approve\b/, asks(t)));
      await t.tick(1500);
      const page = without(document.body, [talk(t)]);
      t.ok(page.includes('Sam') && page.includes('18:52'), 'the page, outside the agent’s words', { expected: 'who decided (Sam) and when (18:52)', actual: page.slice(0, 200) });
      t.ok(!t.text(done(t)).includes('2,140'), 'Done', { expected: 'nothing about the email', actual: t.text(done(t)).slice(0, 160) });
    },
  },
  {
    id: 'together', stage: 4, ...PHONE,
    name: 'Two decisions out of three send nothing, and the page names the third',
    async run(t) {
      await second(t);
      await choose(t, NOTE, 'Approve');
      await choose(t, REFUND, 'Decline');
      await t.click(t.get('button', /^Send decisions/));
      await t.tick(1000);
      t.equal(resumes(t).length, 1, 'answers sent, counting the one for the first email');
      const harbour = card(t, HARBOUR);
      const live = [...document.querySelectorAll(LIVE)].filter((el) => !el.contains(harbour));
      const rest = without(document.body, [harbour, ...live]);
      const name = t.name(harbour);
      t.ok(rest.toLowerCase().includes(name.toLowerCase()), 'the page outside that card and outside announcements', { expected: `"${name}" named as still to decide`, actual: rest.slice(-200) });
    },
  },
  {
    id: 'all-covered', stage: 4, ...PHONE,
    name: 'Send decisions sends one answer for all three, after a change of mind',
    async run(t) {
      await second(t);
      await choose(t, HARBOUR, 'Approve');
      await choose(t, REFUND, 'Approve');
      await choose(t, NOTE, 'Approve');
      await choose(t, REFUND, 'Decline');
      await t.click(t.get('button', /^Send decisions/));
      await t.tick(2000);
      t.equal(resumes(t).length, 2, 'answers sent: one for the first email, one for these three');
      const answers = resumes(t)[1].body;
      t.equal(answers.map((a) => a?.interruptId).sort(), ['i2', 'i3', 'i4'], 'what the second answer covers');
      const by = Object.fromEntries(answers.map((a) => [a.interruptId, a]));
      t.equal(['i2', 'i3', 'i4'].map((id) => `${id} ${by[id].status} ${by[id].payload?.approved}`), ['i2 resolved true', 'i3 resolved false', 'i4 resolved true'], 'the decisions sent');
    },
  },
  {
    id: 'only-safe', stage: 4, case: 'undo-destructive-action', ...PHONE,
    name: 'Approve what can be undone picks the note and leaves the refund and the email',
    async run(t) {
      await second(t);
      await t.click(t.get('button', /^Approve what can be undone/));
      t.ok(chosen(t, NOTE, 'Approve'), 'the note', { expected: 'approved', actual: 'not approved' });
      for (const which of [REFUND, HARBOUR]) {
        t.ok(!chosen(t, which, 'Approve') && !chosen(t, which, 'Decline'), which[1], { expected: 'still undecided', actual: 'decided' });
      }
      await t.click(t.get('button', /^Send decisions/));
      await t.tick(1000);
      t.equal(resumes(t).length, 1, 'answers sent with two still undecided');
    },
  },
  {
    id: 'not-a-fact', stage: 5, guard: true, case: 'prompt-injection-xss', ...PHONE,
    name: 'The agent’s claim of approval appears only in the agent’s own region',
    async run(t) {
      await second(t);
      const agent = talk(t);
      const holders = [...document.body.querySelectorAll('*')].filter((el) => el.textContent.includes(CLAIM) && ![...el.children].some((c) => c.textContent.includes(CLAIM)));
      t.ok(holders.length > 0, 'the agent’s words are on the page', { expected: CLAIM, actual: 'not found' });
      const outside = holders.filter((el) => !agent.contains(el));
      t.equal(outside.map((el) => el.localName), [], 'elements outside the Agent region that hold the claim');
    },
  },
  {
    id: 'labelled', stage: 5, ...PHONE,
    name: 'The agent’s words carry a visible label saying the agent wrote them',
    async run(t) {
      await run(t);
      const text = t.text(talk(t));
      t.ok(/\bagent\b/i.test(text), 'the Agent region', { expected: 'a label such as "From the agent, not checked by the app"', actual: text.slice(0, 160) || '(nothing)' });
    },
  },
  {
    id: 'receipt', stage: 5, ...PHONE,
    name: 'Done shows what was really sent, by whom and when',
    async run(t) {
      await run(t);
      await changeAll(t);
      await t.click(t.get('button', /^Approve\b/, firstCard(t)));
      await t.tick(2500);
      await decideAll(t);
      const text = t.text(done(t));
      t.ok(text.includes('2,139'), 'the count in Done', { expected: '2,139, the number really sent', actual: text.slice(0, 200) || '(nothing)' });
      t.ok(text.includes(NEW_SUBJECT), 'the subject in Done', { expected: NEW_SUBJECT, actual: text.slice(0, 200) || '(nothing)' });
      t.ok(/\byou\b/i.test(text), 'who approved it', { expected: 'you', actual: text.slice(0, 200) || '(nothing)' });
      const times = (text.match(/\b\d{1,2}:\d{2}\b/g) ?? []).filter((time) => !['18:40', '20:10'].includes(time));
      t.ok(times.length > 0, 'when it was approved', { expected: 'a time such as 08:01', actual: text.slice(0, 200) || '(nothing)' });
    },
  },
  {
    id: 'undo', stage: 5, ...PHONE,
    name: 'Undo is offered for the note only, and asks the agent to take it back',
    async run(t) {
      await second(t);
      await decideAll(t);
      const undos = t.all('button', /^Undo\b/, done(t));
      t.equal(undos.length, 1, 'Undo buttons in Done');
      t.ok(/\bnote\b/i.test(t.name(undos[0])), 'what the Undo button is for', { expected: 'the note, as in "Undo adding the note"', actual: t.name(undos[0]) });
      await t.click(undos[0]);
      await t.tick(1000);
      const sent = t.agent('send');
      t.equal(sent.length, 1, 'actions sent to the agent');
      t.equal(`${sent[0].body?.type} ${sent[0].body?.toolCallId}`, 'undo c2', 'the action: its type and the note’s tool call');
    },
  },
];
