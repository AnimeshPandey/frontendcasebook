import { test, expect } from '@playwright/test';
import tokens from '../../lib/tokens.js';

// Each --casebook-* role and the token it must resolve to; contrast is checked on the tokens in tests/unit/tokens.test.mjs.
const ROLES: Record<string, string> = {
  '--casebook-ink': 'ink', '--casebook-ink-muted': 'ink-2', '--casebook-ink-faint': 'ink-3',
  '--casebook-bg': 'bg', '--casebook-surface-2': 'surface-2', '--casebook-border-2': 'border-2',
  '--casebook-ok': 'casebook-ok', '--casebook-critical': 'casebook-critical', '--casebook-warn': 'casebook-warn',
  '--broken': 'broken', '--fixed': 'fixed', '--on-state': 'on-state',
};

for (const theme of tokens.THEMES) {
  test(`${theme}: the page draws the colours tokens/tokens.json gives`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem('theme', t), theme);
    await page.goto('/cases/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    const drawn = await page.evaluate((names) => {
      const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
      const probe = document.body.appendChild(document.createElement('i'));
      return Object.fromEntries(names.map((n) => {
        probe.style.color = `var(${n})`;
        cv.fillStyle = getComputedStyle(probe).color;
        cv.fillRect(0, 0, 1, 1);
        return [n, [...cv.getImageData(0, 0, 1, 1).data].slice(0, 3)];
      }));
    }, Object.keys(ROLES));
    const want = tokens.theme(theme);
    expect(drawn).toEqual(Object.fromEntries(Object.entries(ROLES).map(([role, token]) => [role, tokens.rgb(want[token])])));
  });
}
