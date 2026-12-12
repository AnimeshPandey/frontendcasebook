import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const COUNTS = [0, 1, 2, 3, 4, 5, 11, 12, 14, 21, 22, 25, 101, 102, 112, 1.5];
const MESSAGE = { one: '# plik', few: '# pliki', many: '# plików', other: '# pliku' };
const pl = new Intl.PluralRules('pl');
const nf = new Intl.NumberFormat('pl');

export const right = (n) => MESSAGE[pl.select(n)].replace('#', nf.format(n));
export const english = (n) => (n === 1 ? '1 plik' : `${nf.format(n)} plików`);
export const wrongUpTo100 = () => Array.from({ length: 101 }, (_, n) => n).filter((n) => english(n) !== right(n)).length;

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  const code = fixed
    ? '{count, plural, one {# plik} few {# pliki} many {# plików} other {# pliku}}'
    : "count === 1 ? '1 plik' : count + ' plików'";
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">The Polish build of a file-sharing app shows how many files are in a folder. ${fixed ? 'The message has one form per Polish plural category, and <code>Intl.PluralRules</code> picks the category.' : 'The code was written for English: one form for 1, another for everything else.'}</p>
    <pre style="margin:8px 0 0;padding:8px;border-radius:6px;background:var(--casebook-bg);border:1px solid var(--casebook-border);font-size:12px;white-space:pre-wrap;overflow-wrap:anywhere;"><code>${code}</code></pre>
    <button type="button" data-run style="${BTN}font-weight:600;margin-top:8px;">Show 16 folder counts</button>
    <div data-out role="status" style="margin-top:8px;font-size:13px;line-height:1.6;"></div>`;
  vp.querySelector('[data-run]').addEventListener('click', () => {
    const items = COUNTS.map((n) => {
      const shown = fixed ? right(n) : english(n);
      const bad = shown !== right(n);
      return `<li style="padding:4px 8px;border-radius:6px;border:1px solid ${bad ? BAD : 'var(--casebook-border)'};">${shown}${bad ? ` <span style="color:${BAD};">✗ should be ${right(n)}</span>` : ''} <span style="font-size:12px;">(${pl.select(n)})</span></li>`;
    }).join('');
    const wrong = fixed ? 0 : wrongUpTo100();
    vp.querySelector('[data-out]').innerHTML = `${fixed
      ? `<strong style="color:${OK};">Every count reads correctly.</strong> 22 takes <em>few</em>, 12 and 112 take <em>many</em>, and 1,5 takes <em>other</em>.`
      : `<strong style="color:${BAD};">${wrong} of the 101 counts from 0 to 100 use the wrong word</strong>, plus every fraction. 2, 3, 4, 22, 23, 24 and so on need <em>pliki</em>.`}
      <ul role="list" style="list-style:none;padding:0;margin:8px 0 0;display:flex;flex-wrap:wrap;gap:6px;">${items}</ul>`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
