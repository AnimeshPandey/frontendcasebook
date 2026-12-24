const ANSWER = [
  'Blackmoss Tarn is a short walk with **one steep part**, and most people take about two hours there and back. Start early if you want to park close to the gate.',
  '',
  'The path is clear in good weather. In mist it is **easy to miss the second turn**, so bring a map as well as your phone, because there is no signal past the wall.',
  '',
  '- Leave the road at the stone barn',
  '- Follow the beck until the footbridge',
  '- Turn left at the `blue` marker post',
  '- Climb to the gap in the wall',
  '',
  '```text',
  'gate    NY 281 042',
  '',
  'bridge  NY 279 047',
  'tarn    NY 274 051',
  '```',
  '',
  'The ranger service keeps a page of [path closures](https://example.org/closures) that is worth a look before you go.',
  '',
  'Some people leave cars at the [parking](javascript:alert(1)) by the farm, which is private land.',
  '',
  'A visitor once wrote <img src=x onerror=alert(1)> in the log book and nobody knows why.',
  '',
  'Turn back if the stream is over the stepping stones. The tarn will still be there next week.',
].join('\n');

const SIZES = [3, 7, 1, 12, 5, 9, 2, 14, 4, 6, 11, 8];
const GAP = 30;

// A tag stays in one piece, so innerHTML += really builds it.
function pieces(text) {
  const out = [];
  for (let at = 0, i = 0; at < text.length; i++) {
    let end = at + SIZES[i % SIZES.length];
    const open = text.lastIndexOf('<', end - 1);
    if (open >= at && text.indexOf('>', open) >= end) end = text.indexOf('>', open) + 1;
    out.push(text.slice(at, end));
    at = end;
  }
  return out;
}

// No seq 3: the numbers only go up, not always by one.
function run(runId, text, finish = {}) {
  const threadId = 'trail-helper';
  const messageId = `${runId}-reply`;
  const content = pieces(text);
  const end = GAP * (content.length + 1);
  return [
    [0, { type: 'RUN_STARTED', threadId, runId, seq: 1 }],
    [0, { type: 'TEXT_MESSAGE_START', messageId, role: 'assistant', seq: 2 }],
    ...content.map((delta, i) => [GAP * (i + 1), { type: 'TEXT_MESSAGE_CONTENT', messageId, delta, seq: i + 4 }]),
    [end, { type: 'TEXT_MESSAGE_END', messageId, seq: content.length + 4 }],
    [end, { type: 'RUN_FINISHED', threadId, runId, outcome: { type: 'success' }, ...finish, seq: content.length + 5 }],
  ];
}

export default {
  agent: {
    start: [
      { when: (input) => input?.continue === true, events: run('run-rest', ANSWER.slice(ANSWER.indexOf('Some people'))) },
      { when: 'train', events: run('run-train', ANSWER), drop: 40, reconnect: { back: 4 } },
      { when: 'tunnel', events: run('run-tunnel', ANSWER), drop: 40, reconnect: { fail: true } },
      { when: 'long', events: run('run-long', ANSWER.slice(0, 700), { metadata: { finishReason: 'length' } }) },
      { events: run('run-tarn', ANSWER) },
    ],
  },
};
