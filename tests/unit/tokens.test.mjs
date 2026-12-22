import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const tokens = createRequire(import.meta.url)('../../lib/tokens.js');

for (const name of tokens.THEMES) {
  test(`${name}: text reads at 4.5:1 and status colours stay apart for colour-blind readers`, () => {
    const m = tokens.measure(name);
    const fails = [
      ...m.text.filter((x) => x.ratio < 4.5).map((x) => `--${x.fg} on --${x.bg} ${x.ratio.toFixed(2)}:1`),
      ...m.states.filter((x) => x.ratio < 4.5).map((x) => `--on-state on --${x.bg} ${x.ratio.toFixed(2)}:1`),
      ...(m.edges < 3 ? [`--border-2 on --bg ${m.edges.toFixed(2)}:1`] : []),
      ...m.gaps.filter((x) => x.apart < 9).map((x) => `--${x.a} vs --${x.b} with ${x.vision}: ${x.apart.toFixed(1)} apart`),
    ];
    assert.deepEqual(fails, []);
  });
}

test('the generated stylesheet has one block per token group and only resolvable values', () => {
  const css = tokens.css();
  const t = tokens.load();
  for (const name of ['ref', 'look', ...tokens.THEMES]) assert.ok(css.includes(`${t[name].$extensions.casebook.selector} {`), name);
  for (const name of tokens.THEMES) assert.doesNotThrow(() => tokens.theme(name));
});
