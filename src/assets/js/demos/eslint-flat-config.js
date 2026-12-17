import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const WARN = 'color-mix(in srgb, #B7791F 65%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const TH = 'text-align:start;padding:4px 6px;';
const TD = 'padding:4px 6px;border-top:1px solid var(--casebook-border);vertical-align:top;';

const RECOMMENDED = { rules: { 'no-unused-vars': 'error', 'no-undef': 'error' } };
const TS_RULES = { 'no-unused-vars': 'off', '@typescript-eslint/no-unused-vars': 'error' };
const CONFIGS = {
  broken: [RECOMMENDED, { files: ['**/*.ts'], rules: TS_RULES }, { ignores: ['dist/'], rules: { 'no-console': 'warn' } }],
  fixed: [{ ignores: ['dist/'] }, RECOMMENDED, { files: ['**/*.{ts,tsx}'], rules: TS_RULES }, { rules: { 'no-console': 'warn' } }],
};
const SOURCE = {
  broken: `export default [
  js.configs.recommended,
  { files: ['**/*.ts'], rules: { ...tsRules } },
  { ignores: ['dist/'], rules: { 'no-console': 'warn' } },
];`,
  fixed: `export default [
  { ignores: ['dist/'] },
  js.configs.recommended,
  { files: ['**/*.{ts,tsx}'], rules: { ...tsRules } },
  { rules: { 'no-console': 'warn' } },
];`,
};
const FILES = [
  ['src/api.ts', [['@typescript-eslint/no-unused-vars', 1]]],
  ['src/Button.tsx', [['@typescript-eslint/no-unused-vars', 1], ['no-console', 1]]],
  ['src/util.js', [['no-console', 1]]],
  ['dist/bundle.js', [['no-undef', 212], ['no-unused-vars', 40]]],
];
const n = (c, word) => `${c} ${word}${c === 1 ? '' : 's'}`;
const DEFAULT_FILES = ['**/*.js', '**/*.mjs', '**/*.cjs'];

function glob(pattern) {
  if (pattern.endsWith('/')) pattern += '**';
  const re = pattern
    .replace(/[.+^$()|[\]\\]/g, '\\$&')
    .replace(/\{([^}]+)\}/g, (_, alts) => `(?:${alts.split(',').join('|')})`)
    .replace(/\*\*\//g, '\u0001')
    .replace(/\*\*/g, '\u0002')
    .replace(/\*/g, '[^/]*')
    .replace(/\u0001/g, '(?:.*/)?')
    .replace(/\u0002/g, '.*');
  return new RegExp(`^${re}$`);
}
const any = (patterns, file) => patterns.some((p) => glob(p).test(file));

function lint(configs, file) {
  const globalIgnores = configs.filter((c) => c.ignores && Object.keys(c).length === 1).flatMap((c) => c.ignores);
  if (any(globalIgnores, file)) return { status: 'ignored' };
  const patterns = [...DEFAULT_FILES, ...configs.flatMap((c) => c.files || [])];
  if (!any(patterns, file)) return { status: 'unmatched' };
  const rules = {};
  for (const c of configs) {
    if (c.ignores && Object.keys(c).length === 1) continue;
    if (c.files && !any(c.files, file)) continue;
    if (c.ignores && any(c.ignores, file)) continue;
    Object.assign(rules, c.rules);
  }
  return { status: 'linted', rules };
}

function setup(vp, mode) {
  vp.innerHTML = `
    <pre style="margin:0;padding:8px 10px;border:1px solid var(--casebook-border);border-radius:8px;font-size:12px;overflow:auto;"><code>// eslint.config.js
${SOURCE[mode]}</code></pre>
    <button type="button" data-run style="${BTN}font-weight:600;margin-top:8px;">Run eslint .</button>
    <div data-out role="status" style="margin-top:8px;font-size:13px;line-height:1.5;color:var(--casebook-ink);overflow-x:auto;"></div>`;

  vp.querySelector('[data-run]').addEventListener('click', () => {
    let errors = 0;
    let warnings = 0;
    let missed = 0;
    const rows = FILES.map(([file, issues]) => {
      const r = lint(CONFIGS[mode], file);
      if (r.status === 'ignored') return [file, `<span style="color:${OK};">Ignored</span>`, '-'];
      if (r.status === 'unmatched') {
        missed += issues.reduce((n, [, c]) => n + c, 0);
        return [file, `<strong style="color:${BAD};">Never linted</strong>`, 'no config matches .tsx'];
      }
      const found = issues.filter(([rule]) => r.rules[rule] && r.rules[rule] !== 'off');
      const e = found.filter(([rule]) => r.rules[rule] === 'error').reduce((n, [, c]) => n + c, 0);
      const w = found.filter(([rule]) => r.rules[rule] === 'warn').reduce((n, [, c]) => n + c, 0);
      errors += e;
      warnings += w;
      return [file, 'Linted', `<span style="color:${e ? BAD : w ? WARN : OK};">${n(e, 'error')}, ${n(w, 'warning')}</span>`];
    });
    vp.querySelector('[data-out]').innerHTML = `<table style="border-collapse:collapse;width:100%;font-size:12.5px;"><thead><tr><th scope="col" style="${TH}">File</th><th scope="col" style="${TH}">ESLint</th><th scope="col" style="${TH}">Problems</th></tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td style="${TD}">${c}</td>`).join('')}</tr>`).join('')}</tbody></table>
      <p style="margin:6px 0 0;">Total: <strong>${n(errors, 'error')}, ${n(warnings, 'warning')}</strong>${missed ? ` · <strong style="color:${BAD};">${missed} real problems in a file nobody linted</strong>` : ''}</p>`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
