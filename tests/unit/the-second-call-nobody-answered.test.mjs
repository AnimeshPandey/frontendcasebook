import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { play } = await import('../../src/assets/js/demos/the-second-call-nobody-answered.js');

const page = readFileSync(new URL('../../src/cases/the-second-call-nobody-answered/index.njk', import.meta.url), 'utf8');
const shown = async (name) => {
  const code = page.match(new RegExp(`<pre class="case-code"><code>(export async function ${name}\\([\\s\\S]*?)</code></pre>`))[1];
  return (await import(`data:text/javascript,${encodeURIComponent(code.replaceAll('&gt;', '>'))}`))[name];
};

const reply = { content: [
  { type: 'text', text: 'Checking both.' },
  { type: 'tool_use', id: 'call_1', name: 'weather', input: { city: 'Pune' } },
  { type: 'tool_use', id: 'call_2', name: 'weather', input: { city: 'Goa' } },
] };
const run = async (name, { city }) => `${city}: clear`;

test('the demo: two calls need two results, one call hides the fault', () => {
  assert.deepEqual(play({ all: false }).missing, ['call_2']);
  assert.equal(play({ all: false, cities: 1 }).accepted, true);
  assert.equal(play({ all: true }).accepted, true);
});

test('the code on the page: the first call against every call', async () => {
  const answerOne = await shown('answerOne');
  const answerAll = await shown('answerAll');
  assert.equal((await answerOne(reply, run)).content.length, 1);
  const sent = await answerAll(reply, run);
  assert.deepEqual(sent.content.map((r) => r.tool_use_id), ['call_1', 'call_2']);
  const broken = await answerAll(reply, async (name, { city }) => {
    if (city === 'Goa') throw new Error('service unavailable');
    return 'clear';
  });
  assert.equal(broken.content.length, 2);
  assert.deepEqual(broken.content[1], { type: 'tool_result', tool_use_id: 'call_2', content: 'service unavailable', is_error: true });
});
