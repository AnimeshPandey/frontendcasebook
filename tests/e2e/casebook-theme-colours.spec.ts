import { test, expect, type Page } from '@playwright/test';

type RGB = [number, number, number];
const THEMES = ['light', 'dark', 'pocket', 'blueprint', 'thermal', 'high-contrast'];
const TEXT = ['--casebook-ink', '--casebook-ink-muted', '--casebook-ink-faint', '--casebook-ok', '--casebook-critical', '--casebook-warn', '--broken', '--fixed'];
const STATUS = ['--casebook-ok', '--casebook-critical', '--casebook-warn'];

const lin = (c: number) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const gam = (c: number) => 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
const lum = (c: RGB) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
const ratio = (a: RGB, b: RGB) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
// Machado, Oliveira and Fernandes (2009), full severity.
const CVD: Record<string, number[]> = {
  protanopia: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deuteranopia: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  tritanopia: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
};
const see = (c: RGB, m?: number[]): RGB => {
  if (!m) return c;
  const l = c.map(lin);
  return [0, 1, 2].map((i) => gam(Math.min(1, Math.max(0, m[i * 3] * l[0] + m[i * 3 + 1] * l[1] + m[i * 3 + 2] * l[2])))) as RGB;
};
const oklab = (c: RGB) => {
  const [r, g, b] = c.map(lin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
};
const apart = (a: RGB, b: RGB) => { const p = oklab(a), q = oklab(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) * 100; };

async function tokens(page: Page, theme: string) {
  await page.addInitScript((t) => localStorage.setItem('theme', t), theme);
  await page.goto('/cases/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
  return page.evaluate((names) => {
    const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    const probe = document.body.appendChild(document.createElement('i'));
    return Object.fromEntries(names.map((n) => {
      probe.style.color = `var(${n})`;
      cv.fillStyle = getComputedStyle(probe).color;
      cv.fillRect(0, 0, 1, 1);
      return [n, [...cv.getImageData(0, 0, 1, 1).data].slice(0, 3)];
    }));
  }, [...TEXT, '--on-state', '--casebook-bg', '--casebook-surface-2', '--casebook-border-2']) as Promise<Record<string, RGB>>;
}

for (const theme of THEMES) {
  test(`${theme}: text reads at 4.5:1 and status colours stay apart for colour-blind readers`, async ({ page }) => {
    const t = await tokens(page, theme);
    const fails: string[] = [];
    for (const bg of ['--casebook-bg', '--casebook-surface-2']) for (const fg of TEXT) {
      const r = ratio(t[fg], t[bg]);
      if (r < 4.5) fails.push(`${fg} on ${bg} ${r.toFixed(2)}:1`);
    }
    for (const bg of ['--broken', '--fixed']) if (ratio(t['--on-state'], t[bg]) < 4.5) fails.push(`--on-state on ${bg}`);
    if (ratio(t['--casebook-border-2'], t['--casebook-bg']) < 3) fails.push('--casebook-border-2 under 3:1');
    const pairs = [['--broken', '--fixed'], ...STATUS.flatMap((a, i) => STATUS.slice(i + 1).map((b) => [a, b]))];
    for (const [a, b] of pairs) for (const [type, m] of [['typical', undefined], ...Object.entries(CVD)] as const) {
      const d = apart(see(t[a], m), see(t[b], m));
      if (d < 9) fails.push(`${a} vs ${b} with ${type}: ${d.toFixed(1)} apart`);
    }
    expect(fails).toEqual([]);
  });
}
