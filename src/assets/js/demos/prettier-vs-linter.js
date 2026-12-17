import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const START = [
  `const items = ['lamp', 'desk', 'chair']`,
  `export function total(cart) {`,
  `  const unused = 1`,
  `  return cart.reduce((sum, item) => sum + item.price, 0)`,
  `}`,
];
const STATEMENTS = [0, 2, 3];

const prettier = (lines) => lines.map((l, i) => {
  let out = l.replace(/'([^']*)'/g, '"$1"');
  if (STATEMENTS.includes(i) && !out.endsWith(';')) out += ';';
  return out;
});
const styleFix = (lines) => lines.map((l, i) => {
  let out = l.replace(/"([^"]*)"/g, "'$1'");
  if (STATEMENTS.includes(i)) out = out.replace(/;$/, '');
  return out;
});
const styleProblems = (lines) => lines.reduce((n, l, i) => n + (l.match(/"[^"]*"/g) || []).length + (STATEMENTS.includes(i) && l.endsWith(';') ? 1 : 0), 0);
const changed = (a, b) => a.filter((l, i) => l !== b[i]).length;

function setup(vp, mode) {
  let code = [...START];
  let last = null;
  vp.innerHTML = `
    <pre style="margin:0;padding:8px 10px;border:1px solid var(--casebook-border);border-radius:8px;font-size:12px;overflow:auto;"><code>// eslint.config.js
${mode === 'fixed' ? 'export default [js.configs.recommended, eslintConfigPrettier];' : `export default [js.configs.recommended, { rules: {
  quotes: ['error', 'single'], semi: ['error', 'never'],
} }];`}</code></pre>
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;">
      <button type="button" data-save style="${BTN}">Save (Prettier formats)</button>
      <button type="button" data-fix style="${BTN}">eslint --fix</button>
      <button type="button" data-ci style="${BTN}font-weight:600;">Run CI</button>
    </div>
    <pre data-code tabindex="0" aria-label="cart.js" style="white-space:pre;margin:8px 0 0;padding:8px 10px;border:1px solid var(--casebook-border);border-radius:8px;font-size:12px;line-height:1.5;overflow:auto;"></pre>
    <div data-out role="status" style="margin-top:6px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></div>`;

  const $ = (s) => vp.querySelector(s);
  const show = (prev) => {
    $('[data-code]').innerHTML = code.map((l, i) => {
      const esc = l.replace(/&/g, '&amp;').replace(/</g, '&lt;');
      return prev && prev[i] !== l ? `<mark style="background:rgba(204,75,60,.18);color:inherit;">${esc}</mark>` : esc;
    }).join('\n');
  };
  show();
  const step = (name, fn) => {
    const prev = code;
    code = fn(code);
    const n = changed(prev, code);
    const flip = last && last !== name && n > 0;
    last = name;
    show(prev);
    $('[data-out]').innerHTML = `${name} changed <strong style="color:${n ? BAD : OK};">${n} lines</strong>.${flip ? ' It undid the other tool\'s change.' : ''}`;
  };
  $('[data-save]').addEventListener('click', () => step('Prettier', prettier));
  $('[data-fix]').addEventListener('click', () => step('ESLint', mode === 'broken' ? styleFix : (l) => l));
  $('[data-ci]').addEventListener('click', () => {
    const formatted = changed(code, prettier(code)) === 0;
    const style = mode === 'broken' ? styleProblems(code) : 0;
    $('[data-out]').innerHTML = `prettier --check: <strong style="color:${formatted ? OK : BAD};">${formatted ? 'pass' : 'fail'}</strong><br>eslint: <strong style="color:${BAD};">${style + 1} ${style ? 'problems' : 'problem'}</strong>${style ? `, ${style} about quotes and semicolons, and 1 real one` : ', the real one'}: 'unused' is assigned a value but never used`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
