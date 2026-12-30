import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAgent, toStream, toSSE, sse, mockFetch } from '../index.js';
import recorded from './recorded.tape.js';

const near = (actual, expected, what) => assert.ok(actual >= expected - 2 && actual <= expected + 80, `${what}: ${actual.toFixed(1)} ms, expected about ${expected}`);
const gaps = (times) => times.slice(1).map((t, i) => t - times[i]);

const ORDER = [
  [0, { type: 'RUN_STARTED', threadId: 't1', runId: 'r1' }],
  [30, { type: 'TEXT_MESSAGE_START', messageId: 'm1', role: 'assistant' }],
  [60, { type: 'TEXT_MESSAGE_CONTENT', messageId: 'm1', delta: 'Looking up ' }],
  [90, { type: 'TOOL_CALL_START', toolCallId: 'c1', toolCallName: 'get_order' }],
  [110, { type: 'TOOL_CALL_ARGS', toolCallId: 'c1', delta: '{"id":"A-17"}' }],
  [130, { type: 'TOOL_CALL_END', toolCallId: 'c1' }],
  [430, { type: 'TEXT_MESSAGE_CONTENT', messageId: 'm1', delta: 'It ships today, 🚚 世界.' }],
  [460, { type: 'RUN_ERROR', message: 'The tracking service timed out.' }],
];
const BOOK = {
  start: [
    { when: 'order', events: ORDER },
    { when: 'drop', drop: 3, events: ORDER.map(([t, e]) => [t, { ...e, runId: e.runId && 'r2' }]) },
    {
      when: 'refund',
      events: [
        [0, { type: 'RUN_STARTED', threadId: 't3', runId: 'r3' }],
        [20, { type: 'RUN_FINISHED', threadId: 't3', runId: 'r3', outcome: { type: 'interrupt', interrupts: [{ id: 'ok-refund' }, { id: 'ok-email' }] } }],
      ],
    },
  ],
  resume: [{ events: [[0, { type: 'RUN_STARTED', threadId: 't3', runId: 'r4' }], [10, { type: 'RUN_FINISHED', threadId: 't3', runId: 'r4' }]] }],
};

async function timed(make) {
  const begun = performance.now();
  const reader = make().getReader();
  const chunks = [];
  const times = [];
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return { chunks, times };
      chunks.push(value);
      times.push(performance.now() - begun);
    }
  } catch (error) {
    return { chunks, times, error, at: performance.now() - begun };
  }
}

const drain = async (events) => {
  const out = [];
  for await (const e of events) out.push(e);
  return out;
};

test('replays one script byte for byte twice, with its gaps', async () => {
  const runs = [];
  for (let i = 0; i < 2; i++) runs.push(await timed(() => toSSE(createAgent(BOOK).start({ text: 'Where is my order?' }))));
  const [a, b] = runs.map((r) => Buffer.concat(r.chunks));
  assert.ok(a.equals(b), 'both replays are the same bytes');
  assert.equal(a.toString(), ORDER.map(([, e], i) => `id: ${i + 1}\ndata: ${JSON.stringify(e)}\n\n`).join(''));
  for (const run of runs) {
    assert.equal(run.chunks.length, ORDER.length, 'one chunk per event');
    run.times.forEach((t, i) => near(t, ORDER[i][0], `event ${i + 1}`));
  }
});

test('toStream gives the events as objects, and cancelling stops the run', async () => {
  const log = [];
  const reader = toStream(createAgent(BOOK, { log }).start('order')).getReader();
  assert.deepEqual((await reader.read()).value, { ...ORDER[0][1], seq: 1 });
  await reader.cancel();
  assert.equal(log.length, 1);
  assert.equal(log[0].last, 1, 'nothing after the first event was played');
});

test('a dropped connection errors the stream, and reconnect picks up after the last event', async () => {
  const agent = createAgent(BOOK);
  const first = await timed(() => toSSE(agent.start('drop')));
  assert.equal(first.chunks.length, 3);
  assert.equal(first.error?.name, 'ConnectionLost');
  near(first.at, ORDER[3][0], 'the drop lands when event 4 was due');
  const again = await drain(agent.reconnect({ runId: 'r2', after: 3 }));
  assert.deepEqual(again.map((e) => e.seq), [4, 5, 6, 7, 8], 'the reconnect resumes after seq 3, and the drop does not repeat');
  await assert.rejects(drain(agent.reconnect({ runId: 'nope' })), /no run called "nope"/);
});

test('an interrupt waits for every answer, and the same answers replay the same run', async () => {
  const agent = createAgent(BOOK);
  const paused = await drain(agent.start('refund'));
  assert.equal(paused.at(-1).outcome.type, 'interrupt');
  const half = await drain(agent.resume([{ interruptId: 'ok-refund', approved: true }]));
  assert.match(half.at(-1).message, /Missing: ok-email/);
  const answers = [{ interruptId: 'ok-email', approved: false }, { interruptId: 'ok-refund', approved: true }];
  const done = await drain(agent.resume(answers));
  assert.equal(done.at(-1).type, 'RUN_FINISHED');
  assert.deepEqual(await drain(agent.resume([...answers].reverse())), done, 'answers in another order are the same resume');
});

test('input nothing on the tape answers gets a RUN_ERROR, and variant picks the rule', async () => {
  const [, refused] = await drain(createAgent(BOOK).start('weather'));
  assert.match(refused.message, /Nothing on the tape answers "weather"/);
  const book = { start: [{ variant: 'slow', events: [[0, { type: 'TEXT', text: 'slow' }]] }, { events: [[0, { type: 'TEXT', text: 'fast' }]] }] };
  assert.equal((await drain(createAgent(book, { variant: 'slow' }).start('x')))[0].text, 'slow');
  assert.equal((await drain(createAgent(book).start('x')))[0].text, 'fast');
});

test('a fixed clock makes events written as functions repeat exactly', async () => {
  const book = { start: [[0, ({ input, now, started }) => ({ type: 'TEXT', text: `${input} at ${now - started}`, at: now })]] };
  const play = () => drain(createAgent(book, { now: () => 1_767_225_600_000 }).start('hi'));
  assert.deepEqual(await play(), await play());
  assert.equal((await play())[0].at, 1_767_225_600_000);
});

test('mockFetch serves the tape to fetch as server-sent events', async () => {
  const fetch = mockFetch(createAgent(BOOK));
  const res = await fetch('/api/agent/start', { method: 'POST', body: JSON.stringify({ text: 'my order' }) });
  assert.equal(res.headers.get('content-type'), 'text/event-stream');
  const direct = Buffer.concat((await timed(() => toSSE(createAgent(BOOK).start({ text: 'my order' })))).chunks).toString();
  assert.equal(await res.text(), direct, 'fetch reads the same bytes as toSSE');

  const stop = new AbortController();
  const reader = (await fetch(new Request('http://x/agent/start', { method: 'POST', body: '"order"' }), { signal: stop.signal })).body.getReader();
  await reader.read();
  stop.abort();
  await assert.rejects(reader.read(), { name: 'AbortError' });

  assert.equal((await fetch('/agent/stats')).status, 404);
});

test('a stream saved by Stream Recorder replays with the same events and gaps', async () => {
  const saved = recorded.agent.start;
  const run = await timed(() => toStream(createAgent(recorded.agent).start({})));
  assert.deepEqual(run.chunks.map(({ seq, ...e }) => e), saved.map(([, e]) => e));
  run.times.forEach((t, i) => near(t, saved[i][0], `event ${i + 1}`));
  assert.ok(Math.max(...gaps(saved.map(([t]) => t))) > 700, 'the recording keeps its 0.8 s pause');
});
