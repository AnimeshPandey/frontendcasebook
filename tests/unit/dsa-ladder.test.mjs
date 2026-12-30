import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { helpers } from '../../packages/runbox/worker.js';

const { same } = helpers();
const folder = new URL('../../src/dsa/ladder/', import.meta.url);
const LEVELS = ['junior', 'mid', 'senior', 'staff'];
const slugs = readdirSync(folder).filter((f) => f.endsWith('.mjs')).map((f) => f.slice(0, -4));

const load = (code, name) => new Function(`${code}\nreturn typeof ${name} === 'function' ? ${name} : undefined;`)();
const passes = (code, tests) => tests.every((t) => same(load(code, t.call)(...structuredClone(t.args)), t.expected));

for (const slug of slugs) {
  const { default: problems } = await import(new URL(`${slug}.mjs`, folder));
  const page = readFileSync(new URL(`../../src/guides/dsa/${slug}.md`, import.meta.url), 'utf8');

  test(`${slug}: five problems, easiest first, each with its own id`, () => {
    assert.equal(problems.length, 5);
    assert.equal(new Set(problems.map((p) => p.id)).size, 5);
    const ranks = problems.map((p) => LEVELS.indexOf(p.level));
    assert.ok(ranks.every((r) => r >= 0));
    assert.deepEqual(ranks, [...ranks].sort((a, b) => a - b));
    assert.equal(ranks[0], 0);
    assert.equal(ranks.at(-1), LEVELS.length - 1);
  });

  for (const problem of problems) {
    test(`${slug}/${problem.id}: the solution passes every test and the starter does not`, () => {
      assert.ok(problem.tests.length >= 5);
      assert.ok(problem.tests.every((t) => t.call === problem.fn));
      assert.ok(passes(problem.solution, problem.tests));
      assert.ok(!passes(problem.starter, problem.tests));
    });

    test(`${slug}/${problem.id}: the page shows the problem and its solution without JavaScript`, () => {
      assert.ok(page.includes(`#### ${problem.title} (${problem.level})\n\n${problem.prompt}\n`), 'title and prompt');
      assert.ok(page.includes(`\`\`\`js\n${problem.solution}\n\`\`\``), 'solution');
    });
  }
}

test('no two problems, on any page, share an id or a title', async () => {
  const all = (await Promise.all(slugs.map((slug) => import(new URL(`${slug}.mjs`, folder))))).flatMap((m) => m.default);
  for (const key of ['id', 'title']) {
    const values = all.map((p) => p[key].toLowerCase());
    assert.deepEqual(values.filter((value, i) => values.indexOf(value) !== i), [], `repeated ${key}`);
  }
});
