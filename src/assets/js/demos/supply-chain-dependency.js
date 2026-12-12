import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const RANGE = '^2.3.0';
const LOCKED = '2.3.1';

const parse = (v) => v.split('.').map(Number);
const cmp = (a, b) => { const x = parse(a), y = parse(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; };
const caret = (range, v) => { const base = range.slice(1); return cmp(v, base) >= 0 && parse(v)[0] === parse(base)[0]; };

function setup(vp, mode) {
  const registry = [
    { v: '2.3.0', scripts: false },
    { v: '2.3.1', scripts: false },
  ];
  vp.innerHTML = `
    <pre style="margin:0;padding:8px 10px;border:1px solid var(--casebook-border);border-radius:8px;font-size:12px;overflow:auto;"><code>// package.json
"tiny-format": "${RANGE}"
${mode === 'fixed' ? `// package-lock.json (committed)
"tiny-format": { "version": "${LOCKED}", "integrity": "sha512-…" }
# CI
npm ci --ignore-scripts` : `// package-lock.json is in .gitignore
# CI
npm install`}</code></pre>
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;">
      <button type="button" data-publish style="${BTN}">Attacker publishes 2.4.0</button>
      <button type="button" data-ci style="${BTN}font-weight:600;">Run the CI install</button>
    </div>
    <p data-reg style="margin:8px 0 0;font-size:13px;color:var(--casebook-ink);"></p>
    <pre data-log aria-label="Install log" style="margin:8px 0 0;padding:8px 10px;min-height:60px;border:1px solid var(--casebook-border);border-radius:8px;font-size:12px;line-height:1.5;white-space:pre-wrap;"></pre>
    <div data-out role="status" style="margin-top:6px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></div>`;

  const $ = (s) => vp.querySelector(s);
  const showRegistry = () => { $('[data-reg]').innerHTML = 'Registry has: ' + registry.map((r) => r.scripts ? `<strong style="color:${BAD};">${r.v} (postinstall)</strong>` : r.v).join(', '); };
  showRegistry();

  $('[data-publish]').addEventListener('click', (e) => {
    registry.push({ v: '2.4.0', scripts: true });
    e.currentTarget.disabled = true;
    showRegistry();
    $('[data-out]').textContent = 'A stolen maintainer token published 2.4.0 with a postinstall script. Run CI again.';
  });

  $('[data-ci]').addEventListener('click', () => {
    const matching = registry.filter((r) => caret(RANGE, r.v)).sort((a, b) => cmp(b.v, a.v));
    const pick = mode === 'fixed' ? registry.find((r) => r.v === LOCKED) : matching[0];
    const ran = pick.scripts && mode !== 'fixed';
    const lines = mode === 'fixed'
      ? [`$ npm ci --ignore-scripts`, `lockfile says tiny-format@${LOCKED}, integrity checked`, `scripts skipped`, `added 1 package`]
      : [`$ npm install`, `no lockfile, resolving ${RANGE}: newest match is ${pick.v}`, ...(pick.scripts ? ['> tiny-format@2.4.0 postinstall', '> node collect.js', 'reading NPM_TOKEN, GITHUB_TOKEN, AWS_SECRET_ACCESS_KEY'] : []), 'added 1 package'];
    $('[data-log]').textContent = lines.join('\n');
    $('[data-out]').innerHTML = ran
      ? `<strong style="color:${BAD};">CI ran code nobody reviewed, with its secrets in the environment.</strong>`
      : `<strong style="color:${OK};">Installed ${pick.v}.</strong> ${mode === 'fixed' && registry.length > 2 ? '2.4.0 exists, but nothing installs it until someone updates the lockfile in a reviewed PR.' : ''}`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
