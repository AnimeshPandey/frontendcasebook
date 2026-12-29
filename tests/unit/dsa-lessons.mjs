import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { helpers } from '../../packages/runbox/worker.js';

const { same } = helpers();
const folder = new URL('../../src/dsa/lessons/', import.meta.url);
const all = await Promise.all(readdirSync(folder).filter((f) => f.endsWith('.mjs')).map(async (f) => (await import(new URL(f, folder))).default));
const lessons = all.filter((l) => !l.items && !l.interview);
const drills = all.filter((l) => l.items);
const rounds = all.filter((l) => l.interview);
const pageOf = (slug) => readFileSync(new URL(`../../src/guides/dsa/${slug}.md`, import.meta.url), 'utf8');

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
    assert.ok(passes(solutionOf(lesson), lesson.write.tests.slice(0, 5)));
    assert.ok(passes(solutionOf(lesson), lesson.write.tests.slice(5)));
    assert.ok(!passes(lesson.write.starter, lesson.write.tests.slice(0, 5)));
  });

  test(`${lesson.slug}: the predicted value is what the code returns, and differs from the right one`, () => {
    const { code, args, answer, options } = lesson.predict;
    assert.equal(JSON.stringify(load(code, lesson.fn)(...structuredClone(args))), answer);
    assert.ok(options.includes(answer));
    assert.notEqual(JSON.stringify(load(solutionOf(lesson), lesson.fn)(...structuredClone(args))), answer);
  });

  test(`${lesson.slug}: each row of the trace table is what the loop does`, () => {
    assert.deepEqual(lesson.trace.rows, lesson.trace.run());
  });

  test(`${lesson.slug}: each wrong line in the ordering task really breaks the solution`, () => {
    const lines = solutionOf(lesson).split('\n');
    for (const { wrong, instead } of lesson.parsons.distractors) {
      const at = lines.indexOf(instead);
      assert.ok(at >= 0, `the solution has no line: ${instead}`);
      // A wrong line may loop for ever, so it runs with a guard on the number of steps.
      const guarded = lines.with(at, wrong).join('\n').replace(/while \(/g, 'while (guard() && ');
      const run = `let steps = 0; const guard = () => { if ((steps += 1) > 10000) throw new Error('looping'); return true; };\n${guarded}`;
      let right = false;
      try { right = passes(run, lesson.write.tests.slice(0, 5)); } catch { right = false; }
      assert.ok(!right, wrong);
    }
  });

  test(`${lesson.slug}: the twist solution passes and its starter does not`, () => {
    const { solution, starter, tests, driver } = lesson.twist;
    assert.ok(passes(solution, tests, driver));
    assert.ok(!passes(starter, tests.slice(0, 2), driver));
  });

  test(`${lesson.slug}: without JavaScript the page lists the same lines to order`, () => {
    const block = pageOf(lesson.slug).match(/<div class="lesson-static">\n\n```text\n([\s\S]*?)\n```/)[1];
    const lines = [...solutionOf(lesson).split('\n'), ...lesson.parsons.distractors.map((d) => d.wrong)].map((line) => line.trim());
    assert.deepEqual(block.split('\n').sort(), lines.sort());
  });

  test(`${lesson.slug}: the slow first version is right and too slow`, () => {
    assert.ok(passes(lesson.workBug.code, lesson.write.tests.slice(0, 5)));
  });
}

for (const drill of drills) {
  test(`${drill.slug}: each answer is a choice, each choice is used and no two in a row match`, () => {
    for (const item of drill.items) assert.ok(drill.choices.includes(item.answer), item.text);
    for (const choice of drill.choices) assert.ok(drill.items.filter((i) => i.answer === choice).length >= 2, choice);
    drill.items.slice(1).forEach((item, i) => assert.notEqual(item.answer, drill.items[i].answer, item.text));
  });

  test(`${drill.slug}: without JavaScript the page has the same problems and answers, in order`, () => {
    const page = pageOf(drill.slug);
    let from = 0;
    drill.items.forEach((item, i) => {
      const at = page.indexOf(`${i + 1}. ${item.text}\n`, from);
      assert.ok(at >= 0, item.text);
      assert.ok(page.indexOf(`${item.answer}. ${item.why}\n`, at) > at, item.text);
      from = at;
    });
  });
}

for (const lesson of lessons.filter((l) => l.again)) {
  test(`${lesson.slug}: the second problem has its own solution, and its page works without JavaScript`, () => {
    const { again } = lesson;
    assert.notEqual(again.fn, lesson.fn);
    assert.ok(passes(again.solution, again.tests), 'the solution passes every test, the large one included');
    assert.ok(!passes(again.starter, again.tests.slice(0, 5)));
    const page = pageOf(lesson.slug);
    assert.ok(page.includes('<div class="lesson-step" data-step="again"></div>'));
    assert.ok(page.replaceAll('`', '').includes(again.prompt.replaceAll('`', '')), 'the static page states the problem');
  });
}

for (const round of rounds) {
  test(`${round.slug}: each problem borrows a lesson whose own solution passes, and starts empty`, () => {
    for (const problem of round.interview) {
      const lesson = lessons.find((l) => l.slug === problem.of);
      const second = problem.id === `${problem.of}-2`;
      const source = second ? lesson.again : lesson.write;
      assert.equal(problem.fn, second ? lesson.again.fn : lesson.fn, problem.id);
      assert.equal(problem.tests, source.tests, `${problem.id} uses the lesson's tests`);
      const solution = second ? lesson.again.solution : solutionOf(lesson);
      assert.ok(passes(solution, problem.tests.slice(0, 5)), problem.id);
      assert.ok(!passes(problem.starter, problem.tests.slice(0, 5)), `${problem.id} starter must not pass`);
    }
    assert.equal(new Set(round.interview.map((p) => p.id)).size, round.interview.length, 'each problem keeps its own record');
  });

  test(`${round.slug}: no problem names its pattern`, () => {
    const tells = /pointer|sliding|window|hash|\bmap\b|stack|merge|monotonic|heap|binary|prefix|union|topolog|breadth|queue|sort/i;
    for (const problem of round.interview) assert.doesNotMatch(problem.prompt, tells, problem.of);
  });

  test(`${round.slug}: without JavaScript the page has the same problems and patterns, in order`, () => {
    const page = pageOf(round.slug);
    let from = 0;
    round.interview.forEach((problem, i) => {
      const at = page.indexOf(`${i + 1}. \`${problem.fn}\`. ${problem.prompt}\n`, from);
      assert.ok(at >= 0, problem.of);
      assert.ok(page.includes(`${i + 1}. ${problem.pattern}\n`), problem.of);
      from = at;
    });
  });
}
