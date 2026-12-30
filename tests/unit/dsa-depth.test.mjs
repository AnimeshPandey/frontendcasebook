// Every depth section: each change really gives what the page says, and each count is what the code does.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import vm from 'node:vm';
import { helpers } from '../../packages/runbox/worker.js';

const folder = new URL('../../src/dsa/depth/', import.meta.url);
const slugs = readdirSync(folder).filter((f) => f.endsWith('.mjs')).map((f) => f.slice(0, -4));
const HEADINGS = ['Why it works', 'Mistakes that look right', 'What it costs', 'If the question changes', 'When to use something else'];

const apply = (code, edits) => edits.reduce((text, [was, now]) => {
  assert.ok(text.includes(was), `the solution has no ${JSON.stringify(was)}`);
  return text.replace(was, () => now);
}, code);

// A change can loop for ever, so it runs with a time limit of its own.
const run = (code, fn, args) => {
  try {
    // Printed by the runner's own function, so a table says what the reader's results would say.
    return vm.runInNewContext(`${code}\n(${helpers})().show(${fn}(...${JSON.stringify(args)}))`, {}, { timeout: 250 });
  } catch (error) {
    if (error.code === 'ERR_SCRIPT_EXECUTION_TIMEOUT') return 'never returns';
    throw error;
  }
};

// Counts what a version reads, without changing its code: most lessons pass numbers that count their own
// reads, and one that works on text or ids counts in the way its data file says.
const counted = (code, fn, cost, n) => {
  let reads = 0;
  let seed = 1;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const tick = (by = 1) => { reads += by; };
  const value = (number) => ({ valueOf: () => { tick(); return number; } });
  const version = new Function(`${code}\nreturn ${fn};`)();
  const args = cost.args(n, value, random, tick);
  if (cost.around) cost.around(() => version(...args), tick);
  else version(...args);
  return reads;
};

const call = (fn, args) => `${fn}(${args.map((arg) => JSON.stringify(arg)).join(', ')})`;
// A loop that only spins never returns; one that also fills memory ends in an error after a while. Both run until stopped.
const shown = (result) => (result === 'never returns' ? 'runs until stopped' : `\`${result}\``);

for (const slug of slugs) {
  const { default: lesson } = await import(`../../src/dsa/lessons/${slug}.mjs`);
  const { default: depth } = await import(new URL(`${slug}.mjs`, folder));
  const page = readFileSync(new URL(`../../src/guides/dsa/${slug}.md`, import.meta.url), 'utf8');
  const solution = lesson.example.steps.map((s) => s.code).join('\n');

  test(`${slug}: the page has every depth section`, () => {
    for (const heading of HEADINGS) assert.ok(page.includes(`\n### ${heading}\n`), heading);
    assert.ok(depth.mistakes.length >= 4, 'four mistakes or more');
    assert.match(page, /^### .+\(staff\)$/m);
  });

  test(`${slug}: each mistake gives a different answer, and the page prints both`, () => {
    for (const { edits, args } of depth.mistakes) {
      const right = run(solution, lesson.fn, args);
      const wrong = run(apply(solution, edits), lesson.fn, args);
      assert.notEqual(wrong, right);
      const row = `\`${call(lesson.fn, args)}\` | ${shown(right)} | ${shown(wrong)} |`;
      assert.ok(page.includes(row), `the page lacks: ${row}`);
    }
  });

  test(`${slug}: each variant gives what the page says`, () => {
    for (const { edits, args } of depth.variants) {
      const row = `\`${call(lesson.fn, args)}\` | ${shown(run(apply(solution, edits), lesson.fn, args))} |`;
      assert.ok(page.includes(row), `the page lacks: ${row}`);
    }
  });

  test(`${slug}: the counts on the page are what the two versions read`, () => {
    for (const n of depth.cost.sizes) {
      const [fast, slow] = [solution, lesson.workBug.code].map((code) => counted(code, lesson.fn, depth.cost, n));
      const row = `| ${n.toLocaleString('en-US')} | ${fast.toLocaleString('en-US')} | ${slow.toLocaleString('en-US')} |`;
      assert.ok(page.includes(row), `the page lacks: ${row}`);
    }
  });
}
