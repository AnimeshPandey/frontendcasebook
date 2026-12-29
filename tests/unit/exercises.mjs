import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { helpers } from '../../packages/runbox/worker.js';

const { same } = helpers();
const folder = new URL('../../src/exercises/', import.meta.url);
const all = await Promise.all(readdirSync(folder).filter((f) => f.endsWith('.mjs')).map((f) => import(new URL(f, folder))));
const guides = new URL('../../src/guides/', import.meta.url);
const pageOf = (slug) => {
  const found = readdirSync(guides, { recursive: true }).filter((f) => f.endsWith(`/${slug}.md`)).map((f) => readFileSync(new URL(f, guides), 'utf8'));
  return found.find((text) => text.includes(`\nexercise: ${slug}\n`));
};
const passes = (code, { call, args, expected }) => same(new Function(`${code}\nreturn ${call};`)()(...structuredClone(args)), expected);

test('there are exercises', () => assert.ok(all.length > 0));

for (const { default: exercise, solution } of all) {
  test(`${exercise.slug}: the solution passes every test and the starter does not`, () => {
    for (const one of exercise.write.tests) assert.ok(passes(solution, one), one.name);
    assert.ok(!exercise.write.tests.every((one) => passes(exercise.write.starter, one)));
  });

  test(`${exercise.slug}: its guide has the editor and shows the same solution`, () => {
    const page = pageOf(exercise.slug);
    assert.ok(page, 'no guide names this exercise');
    assert.ok(page.includes('<div class="lesson-step" data-step="write"></div>'));
    assert.ok(page.includes('```js\n' + solution + '\n```'));
  });
}
