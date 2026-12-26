import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createAgent } from '../index.js';

const DIR = new URL('../nasty/', import.meta.url);
const tapes = readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => [f, JSON.parse(readFileSync(new URL(f, DIR), 'utf8'))]);
const hurried = (tape) => ({ start: tape.start.map((rule) => ({ ...rule, events: rule.events.map(([, e]) => [0, e]) })) });

test('there are at least fifteen tapes, each saying what a good interface does', () => {
  assert.ok(tapes.length >= 15, `${tapes.length} tapes`);
  assert.equal(new Set(tapes.map(([, t]) => t.title)).size, tapes.length);
  for (const [file, t] of tapes) assert.ok(t.title && t.expect?.length > 40 && t.from, file);
});

for (const [file, tape] of tapes) {
  test(`${file} plays to its end`, async () => {
    const seen = [];
    let lost = false;
    try {
      for await (const event of createAgent(hurried(tape)).start({})) seen.push(event);
    } catch (e) {
      assert.equal(e.name, 'ConnectionLost');
      lost = true;
    }
    assert.equal(seen[0].type, 'RUN_STARTED');
    assert.equal(lost, tape.start[0].drop !== undefined);
    assert.ok(seen.length > 1);
  });
}

const drain = async (run) => {
  const seen = [];
  try {
    for await (const event of run) seen.push(event);
  } catch (e) {
    return { seen, error: e.name };
  }
  return { seen };
};

test('the retry repeats events in one dropped tape and fails in the other', async () => {
  for (const [file, repeats] of [['dropped-then-repeats.json', true], ['dropped-for-good.json', false]]) {
    const agent = createAgent(hurried(Object.fromEntries(tapes)[file]));
    const { seen } = await drain(agent.start({}));
    const last = seen.at(-1).seq;
    const again = await drain(agent.reconnect({ runId: seen[0].runId, after: last }));
    if (repeats) assert.ok(again.seen[0].seq <= last && again.seen.at(-1).type === 'RUN_FINISHED', file);
    else assert.equal(again.error, 'ConnectionLost', file);
  }
});
