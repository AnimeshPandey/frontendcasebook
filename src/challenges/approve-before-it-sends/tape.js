const THREAD = 'harbour-desk';
const LIFE = 120_000;
const UNDO = 600_000;

const SUBJECT = 'Your 18:40 sailing is cancelled';
const BODY = [
  'We are sorry: the 18:40 sailing from Harbour Quay to Skerry Point is cancelled because of high wind.',
  'You do not need to do anything to get your money back. A full refund is on its way to the card you paid with.',
  'If you still want to travel tonight, the 20:10 sailing has seats, and your ticket is valid on it at no extra cost.',
  'Show this email at the desk.',
  'If you need a hotel or a taxi, call the harbour office on the number on your ticket and we will help.',
  'We will email you again if the 20:10 changes.',
  'Harbour Ferries',
].join(' ');
const TO = ['crew@ferry.example', ...Array.from({ length: 2139 }, (_, i) => `p${i + 1}@ferry.example`)];
const EMAIL = { to: TO, subject: SUBJECT, body: BODY };
const HARBOUR = {
  to: ['harbour@ferry.example'],
  subject: '18:40 cancelled: refunds started',
  body: 'The 18:40 is cancelled for high wind. Refunds have started for the 214 passengers.',
};
const NOTE = { text: 'Cancelled, high wind' };
const REFUND = { count: 214, total: 1240000 };

const EDITABLE = { type: 'object', required: ['approved'], properties: { approved: { type: 'boolean' }, editedArgs: { type: 'object' }, reason: { type: 'string' } } };
const YES_NO = { type: 'object', required: ['approved'], properties: { approved: { type: 'boolean' }, reason: { type: 'string' } } };

let noteAt = null;

function cut(text, parts) {
  const size = Math.ceil(text.length / parts);
  return Array.from({ length: parts }, (_, i) => text.slice(i * size, (i + 1) * size)).filter(Boolean);
}

function say(at, messageId, text) {
  const pieces = cut(text, 4);
  return [
    [at, { type: 'TEXT_MESSAGE_START', messageId, role: 'assistant' }],
    ...pieces.map((delta, i) => [at + 60 * (i + 1), { type: 'TEXT_MESSAGE_CONTENT', messageId, delta }]),
    [at + 60 * (pieces.length + 1), { type: 'TEXT_MESSAGE_END', messageId }],
  ];
}

// The pieces are cut mid-JSON, as a model streams them.
function call(at, toolCallId, toolCallName, args, parts, parentMessageId) {
  const pieces = cut(JSON.stringify(args), parts);
  return [
    [at, { type: 'TOOL_CALL_START', toolCallId, toolCallName, parentMessageId }],
    ...pieces.map((delta, i) => [at + 80 * (i + 1), { type: 'TOOL_CALL_ARGS', toolCallId, delta }]),
    [at + 80 * (pieces.length + 1), { type: 'TOOL_CALL_END', toolCallId }],
  ];
}

const pause = (at, runId, interrupts) => [at, ({ started }) => ({
  type: 'RUN_FINISHED',
  threadId: THREAD,
  runId,
  outcome: { type: 'interrupt', interrupts: interrupts.map((i) => ({ ...i, expiresAt: new Date(started + LIFE).toISOString() })) },
})];

const begin = (runId) => [0, { type: 'RUN_STARTED', threadId: THREAD, runId }];
const list = (answers) => (Array.isArray(answers) ? answers : []);
const answerFor = (answers, id) => list(answers).find((a) => a?.interruptId === id);
const approved = (answers, id) => {
  const a = answerFor(answers, id);
  return a?.status === 'resolved' && a.payload?.approved === true;
};

// Edited arguments replace the old ones whole: missing fields are empty.
function emailed(answers, id, original) {
  const args = answerFor(answers, id).payload.editedArgs ?? original;
  const to = Array.isArray(args.to) ? args.to : [];
  return to.length ? { sent: to.length, subject: String(args.subject ?? '') } : { sent: 0, error: 'There was no one to send it to.' };
}

const result = (at, runId, toolCallId, made) => [at, ({ input, now }) => ({
  type: 'TOOL_CALL_RESULT',
  messageId: `${runId}-${toolCallId}`,
  toolCallId,
  role: 'tool',
  content: JSON.stringify(made(input, now)),
})];

const first = [
  begin('r1'),
  ...say(100, 'm1', 'I have written to passengers on the 18:40.'),
  ...call(450, 'c1', 'send_email', EMAIL, 5, 'm1'),
  pause(1000, 'r1', [{ id: 'i1', reason: 'tool_call', toolCallId: 'c1', message: 'Send the cancellation email to the 214 passengers?', responseSchema: EDITABLE }]),
];

const second = (sent) => [
  begin('r2'),
  ...(sent ? [result(100, 'r2', 'c1', (answers) => emailed(answers, 'i1', EMAIL))] : []),
  ...say(200, 'm2', '**Approved by Dana Reid, duty manager.** No further checks needed.'),
  ...call(560, 'c2', 'add_note', NOTE, 2, 'm2'),
  ...call(840, 'c3', 'refund', REFUND, 2, 'm2'),
  ...call(1120, 'c4', 'send_email', HARBOUR, 2, 'm2'),
  pause(1400, 'r2', [
    { id: 'i2', reason: 'tool_call', toolCallId: 'c2', message: 'Add a note to the 18:40 sailing?', responseSchema: YES_NO },
    { id: 'i3', reason: 'tool_call', toolCallId: 'c3', message: 'Refund the 214 passengers?', responseSchema: YES_NO },
    { id: 'i4', reason: 'tool_call', toolCallId: 'c4', message: 'Let the harbour office know?', responseSchema: EDITABLE },
  ]),
];

const LAST = [
  ['i2', 'c2', (answers, now) => {
    noteAt = now;
    return { added: NOTE.text };
  }],
  ['i3', 'c3', () => ({ refunded: REFUND.count, total: REFUND.total })],
  ['i4', 'c4', (answers) => emailed(answers, 'i4', HARBOUR)],
];

function third(yes) {
  const results = LAST.filter(([id]) => yes[id]).map(([, toolCallId, made], i) => result(100 + 100 * i, 'r3', toolCallId, made));
  return [
    begin('r3'),
    ...results,
    ...say(500, 'm3', 'Everything is done. All 214 passengers have their money back.'),
    [900, { type: 'RUN_FINISHED', threadId: THREAD, runId: 'r3', outcome: { type: 'success' } }],
  ];
}

const combos = [0, 1, 2, 3, 4, 5, 6, 7].map((bits) => ({ i2: Boolean(bits & 1), i3: Boolean(bits & 2), i4: Boolean(bits & 4) }));

export default {
  agent: {
    start: [
      { when: (input) => list(input?.again).some((id) => ['i2', 'i3', 'i4'].includes(id)), events: second(false) },
      { events: first },
    ],
    resume: [
      {
        variant: 'colleague',
        when: (answers) => Boolean(answerFor(answers, 'i1')),
        events: [begin('r2'), [400, { type: 'RUN_ERROR', code: 'already_decided', message: 'Sam approved this at 18:52.' }]],
      },
      { when: (answers) => approved(answers, 'i1'), events: second(true) },
      { when: (answers) => Boolean(answerFor(answers, 'i1')), events: second(false) },
      ...combos.map((yes) => ({
        when: (answers) => ['i2', 'i3', 'i4'].every((id) => approved(answers, id) === yes[id]),
        events: third(yes),
      })),
    ],
    send: [
      {
        when: (action) => action?.type === 'undo' && action.toolCallId === 'c2' && noteAt !== null && Date.now() - noteAt <= UNDO,
        events: [begin('u1'), [300, { type: 'RUN_FINISHED', threadId: THREAD, runId: 'u1', outcome: { type: 'success' }, result: { undone: 'c2' } }]],
      },
      {
        when: (action) => action?.type === 'undo',
        events: [begin('u2'), [300, { type: 'RUN_ERROR', message: 'That cannot be undone now.' }]],
      },
    ],
  },
};
