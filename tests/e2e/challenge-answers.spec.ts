import { test, expect, type Page } from '@playwright/test';
import fs from 'fs';
import path from 'path';
import tokens from '../../lib/tokens.js';

// The departure board has its own, deeper spec in challenge-runner.spec.ts.
const ROOT = path.join(__dirname, '../../src/challenges');
const SLUGS = fs.readdirSync(ROOT).filter((f) => f !== 'departure-board' && fs.existsSync(path.join(ROOT, f, 'challenge.json')));
const REPEAT = Number(process.env.CHALLENGE_REPEAT || 1);
const LEVELS = ['junior', 'mid', 'staff'];
const axeSource = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const { THEMES } = tokens;

type Outcome = { id: string; pass: boolean; stuck?: string; what: string; expected: string; actual: string; problems: { message: string }[] };
type Test = { id: string; stage: number; guard?: boolean };

const KEY = 'casebook-challenges-v1';
const fill = (base: string, lines: string[]) => base.replace(/^( *)\/\* blocks \*\/$/m, (_, pad) => lines.map((line) => pad + line).join('\n'));
const files = (dir: string) => Object.fromEntries(fs.readdirSync(dir).map((f) => [f, fs.readFileSync(path.join(dir, f), 'utf8')]));

async function openLab(page: Page, slug: string) {
  await page.goto(`/challenges/${slug}/`);
  await page.addScriptTag({
    type: 'module',
    content: `
      import * as prepare from '/assets/js/challenges/prepare.js';
      import * as frames from '/assets/js/challenges/frames.js';
      await prepare.loadParser();
      const data = JSON.parse(document.getElementById('challenge-data').textContent);
      window.lab = { ...prepare, ...frames, code: await frames.loadRuntime(data), data };
    `,
  });
  await page.waitForFunction(() => 'lab' in window);
  return page.evaluate(() => (window as any).lab.data);
}

const runAll = (page: Page, changed: Record<string, string>): Promise<Outcome[]> => page.evaluate(async (changed) => {
  const { lab } = window as any;
  const { data } = lab;
  const parts = lab.prepareFiles({ ...data.starter, ...changed }, { trusted: data.given });
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:0;bottom:0;width:1px;height:1px;overflow:hidden;opacity:0';
  document.body.append(host);
  const out = [];
  for (const test of data.tests) out.push(await lab.runTest(host, parts, { code: lab.code, tape: data.tape, tests: data.testSource, test }));
  host.remove();
  return out;
}, changed);

const failing = (outcomes: Outcome[], tests: Test[], upTo: number) => outcomes
  .filter((o) => !o.pass && tests.find((t) => t.id === o.id)!.stage <= upTo)
  .map((o) => `${o.id}: ${o.what}, expected ${o.expected}, got ${o.actual}`);

for (const slug of SLUGS) {
  test.describe(`challenge: ${slug}`, () => {
    test('the starter fails every test but the guards', async ({ page }) => {
      test.setTimeout(60_000 + REPEAT * 60_000);
      const data = await openLab(page, slug);
      for (let turn = 0; turn < REPEAT; turn += 1) {
        const outcomes = await runAll(page, {});
        const broke = outcomes.filter((o) => !o.pass && data.tests.find((t: Test) => t.id === o.id).guard).map((o) => `${o.id} got ${o.actual}`);
        expect(outcomes.filter((o) => !o.pass).map((o) => o.id), `turn ${turn} ${broke}`).toEqual(data.tests.filter((t: Test) => !t.guard).map((t: Test) => t.id));
      }
    });

    test('every phone stage passes its own tests and the ones before', async ({ page }) => {
      test.setTimeout(60_000 + REPEAT * 180_000);
      const data = await openLab(page, slug);
      for (let turn = 0; turn < REPEAT; turn += 1) {
        for (const [i, stage] of data.stages.entries()) {
          const main = stage.blocks ? fill(stage.base, stage.blocks) : stage.base;
          const outcomes = await runAll(page, { ...stage.files, 'main.js': main });
          expect(failing(outcomes, data.tests, i + 1), `stage ${i + 1}, turn ${turn}`).toEqual([]);
          // Later stages' tests may provoke errors this stage's code is not yet asked to handle.
          const own = outcomes.filter((o) => data.tests.find((t: Test) => t.id === o.id).stage <= i + 1);
          expect(own.flatMap((o) => o.problems), `stage ${i + 1}`).toEqual([]);
        }
      }
    });

    test('the page itself runs the staff answer green, focus and clicks included', async ({ page, browserName }) => {
      // axe runs once a theme, and each run is slow on a busy machine.
      test.setTimeout(120_000 + THEMES.length * 30_000);
      await page.addInitScript(([key, value]) => {
        if (!sessionStorage.getItem('seeded')) localStorage.setItem(key, value);
        sessionStorage.setItem('seeded', '1');
      }, [KEY, JSON.stringify({ [slug]: { mode: 'type', files: files(path.join(ROOT, slug, 'solutions', 'staff')), opened: 5, view: 5 } })]);
      await page.addInitScript(() => addEventListener('focusin', (e) => {
        if ((e.target as Element).closest?.('[data-test-host]')) (window as any).stolen = ((window as any).stolen ?? 0) + 1;
      }, true));
      await page.goto(`/challenges/${slug}/`);
      const total = await page.evaluate(() => JSON.parse(document.getElementById('challenge-data')!.textContent!).tests.length);
      await page.locator('[data-begin]').click();
      await page.locator('[data-mode="type"]').click();
      await expect(page.locator('.cm-content')).toBeVisible();
      await page.locator('[data-run]').focus();
      await page.keyboard.press('Enter');
      await expect(page.locator('[data-summary]')).toContainText('passed', { timeout: 60_000 });
      await expect(page.locator('[data-summary]')).toContainText(`${total} of ${total} passed`);
      expect(await page.evaluate(() => (window as any).stolen ?? 0), 'times focus went into a test frame').toBe(0);
      await expect(page.locator('[data-run]'), 'the tests left focus where the reader had it').toBeFocused();
      // axe itself crashes the Firefox tab on challenge pages.
      if (browserName === 'firefox') return;
      await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; animation: none !important; }' });
      // axe calls a target under the sticky timer too small, so judge from the top, not where the clicks left the page.
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await page.evaluate(axeSource);
      const found: string[] = [];
      for (const theme of THEMES) {
        await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
        const { violations } = await page.evaluate(() => (window as any).axe.run(document, { iframes: false, runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } }));
        for (const v of violations) for (const n of v.nodes.slice(0, 3)) found.push(`[${theme}] ${v.id}: ${n.target.join(' ')} ${n.any?.[0]?.message ?? ''}`);
      }
      expect(found, found.join('\n')).toEqual([]);
    });

    test('every model answer passes every test', async ({ page }) => {
      test.setTimeout(60_000 + REPEAT * 120_000);
      const data = await openLab(page, slug);
      for (let turn = 0; turn < REPEAT; turn += 1) {
        for (const level of LEVELS) {
          const outcomes = await runAll(page, files(path.join(ROOT, slug, 'solutions', level)));
          expect(failing(outcomes, data.tests, Infinity), `${level}, turn ${turn}`).toEqual([]);
          expect(outcomes.flatMap((o) => o.problems), level).toEqual([]);
        }
      }
    });
  });
}
