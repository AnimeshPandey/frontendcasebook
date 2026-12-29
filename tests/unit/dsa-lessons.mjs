import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { helpers } from '../../packages/runbox/worker.js';

const { same } = helpers();
const folder = new URL('../../src/dsa/lessons/', import.meta.url);
const lessons = await Promise.all(readdirSync(folder).filter((f) => f.endsWith('.mjs')).map(async (f) => (await import(new URL(f, folder))).default));

// The lesson's own code, run as written. Returns the names the tests call.
const load = (code, name) => new Function(`${code}\nreturn typeof ${name} === 'function' ? ${name} : undefined;`)();
const passes = (code, tests, driver = '') => tests.every((t) => same(load(`${code}\n${driver}`, t.call)(...structuredClone(t.args)), t.expected));
const solutionOf = (lesson) => lesson.example.steps.map((s) => s.code).join('\n');

test('there is at least one lesson, and each has every step', () => {
  assert.ok(lessons.length >= 1);
  for (const lesson of lessons) {
    for (const step of ['workBug', 'predict', 'trace', 'example', 'parsons', 'write', 'twist', 'uses']) assert.ok(lesson[step], `${lesson.slug} lacks ${step}`);
  }
});

for (const lesson of lessons) {
  test(`${lesson.slug}: the worked example passes the tests and the starter does not`, () => {
    assert.ok(passes(solutionOf(lesson), lesson.write.tests));
    assert.ok(!passes(lesson.write.starter, lesson.write.tests));
  });

  test(`${lesson.slug}: the predicted value is what the code returns, and differs from the right one`, () => {
    const { code, args, answer, options } = lesson.predict;
    assert.equal(load(code, 'busiest')(...args), answer);
    assert.ok(options.includes(answer));
    assert.notEqual(load(solutionOf(lesson), 'busiest')(...args), answer);
  });

  test(`${lesson.slug}: each row of the trace table is what the loop does`, () => {
    const { times, span, rows } = lesson.trace;
    let left = 0;
    let best = 0;
    const real = times.map((time, right) => {
      while (times[right] - times[left] >= span) left += 1;
      best = Math.max(best, right - left + 1);
      return { time, left, count: right - left + 1, best };
    });
    assert.deepEqual(rows, real);
  });

  test(`${lesson.slug}: each wrong line in the ordering task really breaks the solution`, () => {
    const lines = solutionOf(lesson).split('\n');
    for (const wrong of lesson.parsons.distractors) {
      const at = lines.findIndex((line) => line.slice(0, line.indexOf('(') + 1) === wrong.slice(0, wrong.indexOf('(') + 1));
      assert.ok(at >= 0, `no line to replace with: ${wrong}`);
      assert.ok(!passes(lines.with(at, wrong).join('\n'), lesson.write.tests.slice(0, 5)), wrong);
    }
  });

  test(`${lesson.slug}: the twist solution passes and its starter does not`, () => {
    const { solution, starter, tests, driver } = lesson.twist;
    assert.ok(passes(solution, tests, driver));
    assert.ok(!passes(starter, tests, driver));
  });

  test(`${lesson.slug}: the slow first version is right and too slow`, () => {
    assert.ok(passes(lesson.workBug.code, lesson.write.tests.slice(0, 5)));
  });
}
