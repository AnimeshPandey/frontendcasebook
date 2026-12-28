import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { play, HISTORY, BUDGETS } = await import('../../src/assets/js/demos/the-result-without-its-call.js');

const page = readFileSync(new URL('../../src/cases/the-result-without-its-call/index.njk', import.meta.url), 'utf8');
const shown = async (name) => {
  const code = page.match(new RegExp(`<pre class="case-code"><code>(export (?:async )?function ${name}\\([\\s\\S]*?)</code></pre>`))[1];
  const plain = code.replaceAll('&gt;', '>').replaceAll('&lt;', '<').replaceAll('&amp;', '&');
  return (await import(`data:text/javascript,${encodeURIComponent(plain)}`))[name];
};
const orphan = (kept) => kept.some((m, i) => m.type === 'result' && kept[i - 1]?.type !== 'call');

test('the trimmer on the page can keep a result without its call', async () => {
  const trim = await shown('trimBroken');
  assert.equal(trim(HISTORY, BUDGETS.normal)[0].type, 'result');
});

test('the fixed trimmer never splits a pair, at any budget', async () => {
  const trim = await shown('trim');
  for (let budget = 0; budget <= 3300; budget += 25) {
    const kept = trim(HISTORY, budget);
    assert.equal(orphan(kept), false, `budget ${budget}`);
    assert.ok(kept.reduce((sum, m) => sum + m.tokens, 0) <= budget);
    assert.ok(!kept.length || kept[0].type === 'person');
  }
  assert.equal(trim(HISTORY, BUDGETS.roomy).length, HISTORY.length);
});

test('the demo matches the trimmers', () => {
  assert.equal(play({ turns: false }).orphan, true);
  assert.equal(play({ turns: false, budget: BUDGETS.roomy }).orphan, false);
  assert.deepEqual(play({ turns: true }).kept.map((m) => m.type), ['person', 'call', 'result', 'reply']);
  assert.equal(play({ turns: true, budget: BUDGETS.tiny }).kept.length, 0);
});
