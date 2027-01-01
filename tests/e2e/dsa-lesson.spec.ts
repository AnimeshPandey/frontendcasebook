import { test, expect } from '@playwright/test';
import lessonData from '../../src/dsa/lessons/sliding-window.mjs';
import pairs from '../../src/dsa/lessons/two-pointers.mjs';
import sums from '../../src/dsa/lessons/prefix-sums.mjs';
import drill from '../../src/dsa/lessons/which-pattern.mjs';
import halving from '../../src/dsa/lessons/binary-search.mjs';
import index from '../../src/dsa/lessons/maps-and-sets.mjs';
import brackets from '../../src/dsa/lessons/stacks.mjs';
import ranges from '../../src/dsa/lessons/merge-intervals.mjs';
import heaps from '../../src/dsa/lessons/heaps.mjs';
import lru from '../../src/dsa/lessons/lru-cache.mjs';
import trees from '../../src/dsa/lessons/trees.mjs';
import order from '../../src/dsa/lessons/dependency-order.mjs';
import edits from '../../src/dsa/lessons/dynamic-programming.mjs';
import next from '../../src/dsa/lessons/monotonic-stack.mjs';
import unions from '../../src/dsa/lessons/union-find.mjs';
import search from '../../src/dsa/lessons/backtracking.mjs';
import links from '../../src/dsa/lessons/linked-list.mjs';
import prefixes from '../../src/dsa/lessons/trie.mjs';
import bookings from '../../src/dsa/lessons/greedy.mjs';
import peaks from '../../src/dsa/lessons/deque.mjs';
import floors from '../../src/dsa/lessons/grid-search.mjs';
import swaps from '../../src/dsa/lessons/merge-sort.mjs';
import routes from '../../src/dsa/lessons/shortest-path.mjs';
import filters from '../../src/dsa/lessons/bloom-filter.mjs';
import rings from '../../src/dsa/lessons/consistent-hashing.mjs';
import picks from '../../src/dsa/lessons/quickselect.mjs';
import spans from '../../src/dsa/lessons/search-tree.mjs';
import tails from '../../src/dsa/lessons/ring-buffer.mjs';
import samples from '../../src/dsa/lessons/reservoir-sampling.mjs';
import matches from '../../src/dsa/lessons/string-matching.mjs';
import recursion from '../../src/dsa/lessons/recursion.mjs';
import bits from '../../src/dsa/lessons/bit-tricks.mjs';
import spanning from '../../src/dsa/lessons/spanning-trees.mjs';
import sweep from '../../src/dsa/lessons/sweep-line.mjs';
import * as x0 from '../../src/exercises/streaming-through-your-server.mjs';
import * as x1 from '../../src/exercises/trimming-conversation-history.mjs';
import * as x2 from '../../src/exercises/rag-pipeline.mjs';
import * as x3 from '../../src/exercises/model-api-limits-and-retries.mjs';
import * as x4 from '../../src/exercises/llm-gateway.mjs';
import * as x5 from '../../src/exercises/permission-aware-retrieval.mjs';
import * as x6 from '../../src/exercises/pagination.mjs';
import * as x7 from '../../src/exercises/queues-and-delivery.mjs';
import * as x8 from '../../src/exercises/idempotency-keys.mjs';
import * as x9 from '../../src/exercises/caching-and-stampedes.mjs';
import sqlRound from '../../src/sql/sql-round.mjs';
import ladderWindow from '../../src/dsa/ladder/sliding-window.mjs';
import ladderPointers from '../../src/dsa/ladder/two-pointers.mjs';
import ladderSearch from '../../src/dsa/ladder/binary-search.mjs';
import ladderMaps from '../../src/dsa/ladder/maps-and-sets.mjs';
import ladderStacks from '../../src/dsa/ladder/stacks.mjs';
import ladderIntervals from '../../src/dsa/ladder/merge-intervals.mjs';
import ladderHeaps from '../../src/dsa/ladder/heaps.mjs';
import ladderTrees from '../../src/dsa/ladder/trees.mjs';
import ladderOrder from '../../src/dsa/ladder/dependency-order.mjs';
import ladderDynamic from '../../src/dsa/ladder/dynamic-programming.mjs';
import ladderList from '../../src/dsa/ladder/linked-list.mjs';
import ladderPrefix from '../../src/dsa/ladder/prefix-sums.mjs';
import ladderMonotonic from '../../src/dsa/ladder/monotonic-stack.mjs';
import ladderBacktracking from '../../src/dsa/ladder/backtracking.mjs';
import ladderGrid from '../../src/dsa/ladder/grid-search.mjs';
import ladderTrie from '../../src/dsa/ladder/trie.mjs';
import ladderUnion from '../../src/dsa/ladder/union-find.mjs';
import ladderPath from '../../src/dsa/ladder/shortest-path.mjs';
import ladderLru from '../../src/dsa/ladder/lru-cache.mjs';
import ladderDeque from '../../src/dsa/ladder/deque.mjs';
import ladderGreedy from '../../src/dsa/ladder/greedy.mjs';
import ladderMerge from '../../src/dsa/ladder/merge-sort.mjs';
import ladderBloom from '../../src/dsa/ladder/bloom-filter.mjs';
import ladderRing from '../../src/dsa/ladder/consistent-hashing.mjs';
import ladderSelect from '../../src/dsa/ladder/quickselect.mjs';
import ladderReservoir from '../../src/dsa/ladder/reservoir-sampling.mjs';
import ladderRingBuffer from '../../src/dsa/ladder/ring-buffer.mjs';
import ladderSearchTree from '../../src/dsa/ladder/search-tree.mjs';
import ladderStrings from '../../src/dsa/ladder/string-matching.mjs';
import ladderRecursion from '../../src/dsa/ladder/recursion.mjs';
import bitsLadder from '../../src/dsa/ladder/bit-tricks.mjs';
import spanningLadder from '../../src/dsa/ladder/spanning-trees.mjs';
import sweepLadder from '../../src/dsa/ladder/sweep-line.mjs';
import sqlWrites from '../../src/sql/transactions-and-isolation.mjs';
import sqlIndexes from '../../src/sql/indexes-and-query-plans.mjs';

const PAGE = '/guides/dsa/sliding-window/';

test.use({ viewport: { width: 375, height: 740 } });

// The code editor takes the text box's place as it comes into view, so wait for it.
async function editorIn(scope: import('@playwright/test').Page | import('@playwright/test').Locator, label = '') {
  const box = scope.locator('.lesson-editor').filter({ hasText: label });
  await box.scrollIntoViewIfNeeded();
  const content = box.locator('.cm-content');
  await expect(content).toBeVisible();
  return content;
}

const sideways = (page: import('@playwright/test').Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const solution = lessonData.example.steps.map((s: { code: string }) => s.code).join('\n');

test('a reader can finish the whole lesson on a narrow screen', async ({ page }) => {
  await page.goto(PAGE);
  const step = (name: string) => page.locator(`.lesson-step[data-step="${name}"]`);

  await step('predict').getByRole('button', { name: 'Check' }).click();
  await expect(step('predict').getByRole('status')).toHaveText('Pick an answer first.');
  await step('predict').getByRole('radio', { name: '2' }).check();
  await step('predict').getByRole('button', { name: 'Check' }).click();
  await expect(step('predict').getByRole('status')).toContainText('Not 2.');
  await step('predict').getByRole('radio', { name: '3' }).check();
  await step('predict').getByRole('button', { name: 'Check' }).click();
  await expect(step('predict').getByRole('status')).toContainText('Yes, 3.');

  const trace = step('trace');
  await expect(trace.getByRole('cell', { name: 'No rows yet.' })).toBeVisible();
  await trace.getByRole('spinbutton', { name: 'Left index' }).fill('9');
  await trace.getByRole('spinbutton', { name: 'Errors in the window' }).fill('1');
  await trace.getByRole('button', { name: 'Check' }).click();
  await expect(trace.getByRole('status')).toHaveText('Look again at the left index.');
  for (const [, left, count] of lessonData.trace.rows) {
    await trace.getByRole('spinbutton', { name: 'Left index' }).fill(String(left));
    await trace.getByRole('spinbutton', { name: 'Errors in the window' }).fill(String(count));
    await page.keyboard.press('Enter');
  }
  await expect(trace.getByRole('status')).toContainText('whole trace');
  await expect(trace.locator('tbody tr')).toHaveCount(lessonData.trace.rows.length);

  const order = step('order');
  const bank = order.getByRole('list', { name: 'Lines to choose from' });
  const own = order.getByRole('list', { name: 'Your program' }).getByRole('button');
  await bank.getByRole('button').first().dblclick();
  await expect(own).toHaveCount(1);
  await own.press('Enter');
  await expect(own).toHaveCount(0);
  for (const line of solution.split('\n')) {
    await bank.getByRole('button', { name: line.trim(), exact: true, disabled: false }).first().press('Enter');
    // Focus stays among the lines still to choose, so a second Enter cannot undo the first.
    await expect(page.locator(':focus')).toHaveText(/\S/);
    await expect(order.getByRole('list', { name: 'Your program' }).locator(':focus')).toHaveCount(0);
  }
  await order.getByRole('button', { name: 'Run the tests' }).click();
  await expect(order.getByText('All 5 tests pass.')).toBeVisible();

  const write = step('write');
  await write.getByRole('button', { name: 'Run the tests' }).click();
  await expect(write.getByText('1 of 6 tests pass.')).toBeVisible();
  await (await editorIn(write)).fill(solution);
  await write.getByRole('button', { name: 'Run the tests' }).click();
  await expect(write.getByText('All 6 tests pass.')).toBeVisible();

  const twist = step('twist');
  await (await editorIn(twist)).fill(lessonData.twist.solution);
  await twist.getByRole('button', { name: 'Run the tests' }).click();
  await expect(twist.getByText('All 3 tests pass.')).toBeVisible();

  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.reload();
  await expect(await editorIn(write)).toHaveText(solution, { useInnerText: true });
  await write.getByRole('button', { name: 'Start again' }).click();
  await expect(await editorIn(write)).toHaveText(lessonData.write.starter, { useInnerText: true });

  // The first prediction was wrong, so that step is not counted.
  await page.goto('/guides/dsa/');
  await expect(page.getByText('4 of 5 steps done: trace, order, write, variation.')).toBeVisible();
  expect(await sideways(page)).toBeLessThanOrEqual(0);
});

test('a step done again on a later day is marked, unless the code was still in the box', async ({ page }) => {
  const earlier = { first: '2020-01-01' };
  await page.addInitScript(([code, record]) => {
    if (localStorage.getItem('casebook-dsa-v1')) return;
    localStorage.setItem('casebook-dsa-v1', JSON.stringify({ 'sliding-window': { twist: code, steps: { predict: record, twist: record } } }));
  }, [lessonData.twist.solution, earlier] as const);
  await page.goto(PAGE);
  await page.locator('.lesson-step[data-step="predict"]').getByRole('radio', { name: '3' }).check();
  await page.locator('.lesson-step[data-step="predict"]').getByRole('button', { name: 'Check' }).click();
  const twist = page.locator('.lesson-step[data-step="twist"]');
  await twist.getByRole('button', { name: 'Run the tests' }).click();
  await expect(twist.getByText('All 3 tests pass.')).toBeVisible();
  const steps = () => page.evaluate(() => JSON.parse(localStorage.getItem('casebook-dsa-v1')!)['sliding-window'].steps);
  expect((await steps()).predict.later).toBeTruthy();
  expect((await steps()).twist.later).toBeUndefined();

  await twist.getByRole('button', { name: 'Start again' }).click();
  await (await editorIn(twist)).fill(lessonData.twist.solution);
  await twist.getByRole('button', { name: 'Run the tests' }).click();
  await expect(twist.getByText('All 3 tests pass.')).toBeVisible();
  expect((await steps()).twist.later).toBeTruthy();
});

test('the recounting version runs out of time on the large case', async ({ page }) => {
  await page.goto(PAGE);
  const write = page.locator('.lesson-step[data-step="write"]');
  await (await editorIn(write)).fill(lessonData.workBug.code);
  await write.getByRole('button', { name: 'Run the tests' }).click();
  await expect(write.getByText(/Still running after 3000 ms during “200,000 errors, in time”/)).toBeVisible({ timeout: 10_000 });
});

test('a newer run wins over a slow older one, and a wrong extra line is named', async ({ page }) => {
  await page.goto(PAGE);
  const write = page.locator('.lesson-step[data-step="write"]');
  await (await editorIn(write)).fill('function busiest() { for (;;) {} }');
  await write.getByRole('button', { name: 'Run the tests' }).click();
  await (await editorIn(write)).fill(solution);
  await write.getByRole('button', { name: 'Run the tests' }).click();
  await expect(write.getByText('All 6 tests pass.')).toBeVisible();
  await page.waitForTimeout(3500);
  await expect(write.getByText('All 6 tests pass.')).toBeVisible();

  const order = page.locator('.lesson-step[data-step="order"]');
  const bank = order.getByRole('list', { name: 'Lines to choose from' });
  const lines = solution.split('\n');
  lines.splice(5, 0, lessonData.parsons.distractors[0].wrong);
  for (const line of lines) await bank.getByRole('button', { name: line.trim(), exact: true, disabled: false }).first().click();
  await order.getByRole('button', { name: 'Run the tests' }).click();
  await expect(order.getByText(/this line is not part of the solution/)).toBeVisible();

  await page.locator('.lesson-step[data-step="trace"]').getByRole('button', { name: 'Show this row' }).click();
  await expect(page.locator('.lesson-step[data-step="trace"]').getByRole('status')).toContainText('new error at 1, left index 0');
});

test('the mixed drill counts first tries and keeps the best score', async ({ page }) => {
  await page.goto('/guides/dsa/which-pattern/');
  const host = page.locator('.lesson-step[data-step="drill"]');
  await host.getByRole('button', { name: 'Check' }).click();
  await expect(host.getByRole('status')).toHaveText('Pick one first.');
  const wrong = drill.choices.find((c: string) => c !== drill.items[0].answer)!;
  await host.getByRole('radio', { name: wrong }).check();
  await host.getByRole('button', { name: 'Check' }).click();
  await expect(host.getByRole('status')).toContainText(`Not ${wrong.toLowerCase()}.`);
  for (const [i, item] of drill.items.entries()) {
    await expect(host.getByText(item.text, { exact: true })).toBeVisible();
    await host.getByRole('radio', { name: item.answer }).check();
    await page.keyboard.press('Enter');
    await expect(host.getByRole('status')).toContainText(item.why);
    await expect(host.getByRole('button', { name: 'Next problem' })).toBeFocused();
    await page.keyboard.press('Enter');
    if (i < drill.items.length - 1) await expect(host.locator('legend')).toBeFocused();
  }
  await expect(host.getByRole('status')).toHaveText('9 of 10 right at the first try. Your best is 9.');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await host.getByRole('button', { name: 'Start again' }).click();
  await expect(host.locator('legend')).toHaveText('Problem 1 of 10');
});

test('a lesson written today comes back tomorrow, empty, and the list says so', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-29T10:00:00'));
  await page.goto(PAGE);
  const write = page.locator('.lesson-step[data-step="write"]');
  await (await editorIn(write)).fill(solution);
  await write.getByRole('button', { name: 'Run the tests' }).click();
  await expect(write.getByText('Write it from blank again on 30 Dec.')).toBeVisible();

  await page.goto('/guides/dsa/');
  await expect(page.getByText('Due again 30 Dec.')).toBeVisible();

  await page.clock.setFixedTime(new Date('2026-12-30T10:00:00'));
  await page.reload();
  await expect(page.getByText('Due now: write it again from blank.')).toHaveCount(1);
  await page.goto(PAGE);
  await expect(write.getByText('Due today: write it again from blank.')).toBeVisible();
  await expect(await editorIn(write)).toHaveText(lessonData.write.starter, { useInnerText: true });
  await (await editorIn(write)).fill(solution);
  await page.reload();
  await expect(await editorIn(write)).toHaveText(solution, { useInnerText: true });
  await write.getByRole('button', { name: 'Run the tests' }).click();
  await expect(write.getByText('Write it from blank again on 2 Jan.')).toBeVisible();
  expect(await sideways(page)).toBeLessThanOrEqual(0);
});

test('the lesson reads in full without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 375, height: 740 } });
  const page = await context.newPage();
  await page.goto(PAGE);
  await expect(page.getByRole('heading', { name: 'Predict' })).toBeVisible();
  await page.getByText('The whole table').click();
  await expect(page.getByRole('cell', { name: '11', exact: true })).toBeVisible();
  await expect(page.locator('.lesson-step').first()).toBeHidden();
  await context.close();
});

for (const [lesson, inTime] of [[pairs, '200,000 payments, in time'], [sums, '200,000 ranges, in time'], [halving, '200,000 positions in 200,000 rows, in time'], [index, '100,000 orders, in time'], [brackets, '100,000 brackets deep, in time'], [ranges, '100,000 meetings, in time'], [heaps, '200,000 times and k of 50,000, in time'], [lru, '62,000 sets and 30,000 reads, in time'], [trees, '100,000 top level comments, in time'], [order, 'a chain of 50,000 tasks, in time'], [edits, 'two words of 1,000 letters, in time'], [next, '200,000 requests getting faster, in time'], [unions, '100,000 items in one chain, in time'], [search, '40 items, most too dear, in time'], [links, '300,000 tracks added in two places, in time'], [prefixes, '50,000 words and 20,000 searches, in time'], [bookings, '60 requests that never clash, in time'], [peaks, '300,000 falling values, window 150,000, in time'], [floors, '40 by 40 open floor, in time'], [swaps, '300,000 reversed, in time'], [routes, '40 forks in a row, in time'], [filters, '100,000 pages, in time'], [rings, '50,000 keys on 10,000 places, in time'], [picks, '200,000 equal values, in time'], [spans, 'a narrow range in 100,000 values'], [tails, '500,000 lines, 100,000 kept, in time'], [samples, '200,000 items, 20,000 kept, in time'], [matches, '200,000 characters, a long pattern, in time'], [recursion, '100,000 replies to one comment'], [bits, '200,001 scans, in time'], [spanning, '30,000 sites in one line, in time'], [sweep, '100,000 jobs, in time']] as const) {
  test(`${lesson.slug} can be finished, and its slow version runs out of time`, async ({ page }) => {
    // Each run builds and checks inputs of a few hundred thousand items. A loaded CI runner has
    // taken more than the usual 10 s to report one, so this test and its three runs get longer.
    test.slow();
    const run = { timeout: 30_000 };
    await page.goto(`/guides/dsa/${lesson.slug}/`);
    const step = (name: string) => page.locator(`.lesson-step[data-step="${name}"]`);
    const answer = lesson.example.steps.map((s: { code: string }) => s.code).join('\n');

    await step('predict').getByRole('radio', { name: lesson.predict.answer }).check();
    await step('predict').getByRole('button', { name: 'Check' }).click();
    await expect(step('predict').getByRole('status')).toContainText(`Yes, ${lesson.predict.answer}.`);

    const trace = step('trace');
    for (const [, first, second] of lesson.trace.rows) {
      // Numbers go in number boxes and words in text boxes.
      const box = (i: number, value: unknown) => trace.getByRole(typeof value === 'number' ? 'spinbutton' : 'textbox', { name: lesson.trace.asks[i] });
      await box(0, first).fill(String(first));
      await box(1, second).fill(String(second));
      await page.keyboard.press('Enter');
    }
    await expect(trace.getByRole('status')).toHaveText(lesson.trace.done);

    const bank = step('order').getByRole('list', { name: 'Lines to choose from' });
    for (const line of answer.split('\n')) await bank.getByRole('button', { name: line.trim(), exact: true, disabled: false }).first().press('Enter');
    await step('order').getByRole('button', { name: 'Run the tests' }).click();
    await expect(step('order').getByText('All 5 tests pass.')).toBeVisible(run);

    await (await editorIn(step('write'), `Your ${lesson.fn} function`)).fill(answer);
    await step('write').getByRole('button', { name: 'Run the tests' }).click();
    await expect(step('write').getByText(`All ${lesson.write.tests.length} tests pass.`)).toBeVisible(run);

    await (await editorIn(step('twist'), `Your ${lesson.twist.fn} function`)).fill(lesson.twist.solution);
    await step('twist').getByRole('button', { name: 'Run the tests' }).click();
    await expect(step('twist').getByText(`All ${lesson.twist.tests.length} tests pass.`)).toBeVisible(run);
    expect(await sideways(page)).toBeLessThanOrEqual(0);

    await (await editorIn(step('write'))).fill(lesson.workBug.code);
    await step('write').getByRole('button', { name: 'Run the tests' }).click();
    await expect(step('write').getByText(`Still running after 3000 ms during “${inTime}”`)).toBeVisible(run);
  });
}

const exercises = [
  ...[x0, x1, x2, x3, x4, x5].map((entry) => ['ai', entry] as const),
  ...[x6, x7, x8, x9].map((entry) => ['backend', entry] as const),
];
for (const [area, { default: exercise, solution: answer }] of exercises) {
  test(`the ${exercise.slug} exercise runs on its guide`, async ({ page }) => {
    await page.goto(`/guides/${area}/${exercise.slug}/`);
    const write = page.locator('.lesson-step[data-step="write"]');
    await (await editorIn(write, `Your ${exercise.fn} function`)).fill(answer);
    await write.getByRole('button', { name: 'Run the tests' }).click();
    await expect(write.getByText(`All ${exercise.write.tests.length} tests pass.`)).toBeVisible();
    expect(await sideways(page)).toBeLessThanOrEqual(0);
  });
}

// Some book chapters end with a guide's exercise.
for (const [chapter, { default: exercise, solution: answer }] of [['111-the-model-gateway', x4], ['174-retrieval-that-respects-permissions', x5], ['175-cursor-pagination-that-holds', x6]] as const) {
  test(`the ${exercise.slug} exercise runs on its book chapter`, async ({ page }) => {
    await page.goto(`/book/${chapter}/`);
    const write = page.locator('.lesson-step[data-step="write"]');
    await (await editorIn(write, `Your ${exercise.fn} function`)).fill(answer);
    await write.getByRole('button', { name: 'Run the tests' }).click();
    await expect(write.getByText(`All ${exercise.write.tests.length} tests pass.`)).toBeVisible();
    expect(await sideways(page)).toBeLessThanOrEqual(0);
  });
}

test('each SQL exercise passes with its solution, and a query that never ends is stopped', async ({ page }) => {
  await page.goto('/guides/coding/sql-round/');
  for (const exercise of sqlRound.exercises) {
    const host = page.locator(`[data-sql="${exercise.id}"]`);
    await (await editorIn(host)).fill(exercise.solution);
    await host.getByRole('button', { name: 'Run the query' }).click();
    await expect(host.getByText('Passed')).toBeVisible({ timeout: 20_000 });
  }
  const first = page.locator(`[data-sql="${sqlRound.exercises[0].id}"]`);
  const run = async (sql: string) => {
    await (await editorIn(first)).fill(sql);
    await first.getByRole('button', { name: 'Run the query' }).click();
  };
  await run('WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n) SELECT count(*) FROM n;');
  await expect(first.getByText('Still running')).toBeVisible({ timeout: 20_000 });
  await run('SELEC name');
  await expect(first.getByText('syntax error')).toBeVisible({ timeout: 20_000 });
  // A limit that would break SQLite for later queries dies with its worker.
  await run('PRAGMA hard_heap_limit = 1000;');
  await expect(first.locator('.lesson-status', { hasNotText: 'Running' })).toBeVisible({ timeout: 20_000 });
  await run(sqlRound.exercises[0].solution);
  await expect(first.getByText('Passed')).toBeVisible({ timeout: 20_000 });
  await run('SELECT name FROM customer;');
  await expect(first.getByText('Not yet')).toBeVisible({ timeout: 20_000 });
  await expect(first.getByRole('table')).toHaveCount(2);
});

test('each write exercise passes with its solution and says when a wrong one fails', async ({ page }) => {
  await page.goto('/guides/backend/transactions-and-isolation/');
  for (const exercise of sqlWrites.exercises) {
    const host = page.locator(`[data-sql="${exercise.id}"]`);
    await (await editorIn(host)).fill(exercise.solution);
    await host.getByRole('button', { name: 'Run the query' }).click();
    await expect(host.getByText('Passed')).toBeVisible({ timeout: 20_000 });
  }
  const seat = page.locator('[data-sql="last-seat"]');
  await (await editorIn(seat)).fill('UPDATE event SET seats = 4 WHERE id = 7;');
  await seat.getByRole('button', { name: 'Run the query' }).click();
  await expect(seat.getByText('wrong when two people buy')).toBeVisible({ timeout: 20_000 });
  await expect(seat.getByRole('table')).toHaveCount(2);
});

test('each index exercise passes with its solution', async ({ page }) => {
  await page.goto('/guides/backend/indexes-and-query-plans/');
  for (const exercise of sqlIndexes.exercises) {
    const host = page.locator(`[data-sql="${exercise.id}"]`);
    await (await editorIn(host)).fill(exercise.wrong[0]);
    await host.getByRole('button', { name: 'Run the query' }).click();
    await expect(host.getByText('Not yet')).toBeVisible({ timeout: 20_000 });
    await (await editorIn(host)).fill(exercise.solution);
    await host.getByRole('button', { name: 'Run the query' }).click();
    await expect(host.getByText('Passed')).toBeVisible({ timeout: 20_000 });
  }
});

const ladders = [['sliding-window', ladderWindow], ['two-pointers', ladderPointers], ['binary-search', ladderSearch], ['maps-and-sets', ladderMaps], ['stacks', ladderStacks], ['merge-intervals', ladderIntervals], ['heaps', ladderHeaps], ['trees', ladderTrees], ['dependency-order', ladderOrder], ['dynamic-programming', ladderDynamic], ['linked-list', ladderList], ['prefix-sums', ladderPrefix], ['monotonic-stack', ladderMonotonic], ['backtracking', ladderBacktracking], ['grid-search', ladderGrid], ['trie', ladderTrie], ['union-find', ladderUnion], ['shortest-path', ladderPath], ['lru-cache', ladderLru], ['deque', ladderDeque], ['greedy', ladderGreedy], ['merge-sort', ladderMerge], ['bloom-filter', ladderBloom], ['consistent-hashing', ladderRing], ['quickselect', ladderSelect], ['reservoir-sampling', ladderReservoir], ['ring-buffer', ladderRingBuffer], ['search-tree', ladderSearchTree], ['string-matching', ladderStrings], ['recursion', ladderRecursion], ['bit-tricks', bitsLadder], ['spanning-trees', spanningLadder], ['sweep-line', sweepLadder]] as const;
for (const [slug, problems] of ladders) {
  test(`each further problem for ${slug} opens, passes with its solution and stays in the page width`, async ({ page }) => {
    await page.goto(`/guides/dsa/${slug}/`);
    const items = page.locator('details.lesson-ladder');
    await expect(items).toHaveCount(problems.length);
    for (const [i, problem] of problems.entries()) {
      const item = items.nth(i);
      await item.locator('summary').first().click();
      await (await editorIn(item, `Your ${problem.fn} function`)).fill(problem.solution);
      await item.getByRole('button', { name: 'Run the tests' }).click();
      await expect(item.getByText(`All ${problem.tests.length} tests pass.`)).toBeVisible();
      await expect(item.locator('summary').first()).toHaveText(`${problem.title} (${problem.level}, solved)`);
    }
    await items.first().getByText('Show one solution').click();
    await expect(items.first().locator('pre code')).toContainText(problems[0].fn);
    expect(await sideways(page)).toBeLessThanOrEqual(0);
  });
}
