import { wireToggleDemo, PRM } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const STEPS = {
  broken: [['eslint . (1,800 files)', 38], ['tsc --noEmit', 21], ['vitest run (all tests)', 64]],
  fixed: [['lint-staged: eslint --fix on 3 files', 0.9], ['lint-staged: prettier --write on 3 files', 0.3]],
};
const PATIENCE = 2;

function setup(vp, mode) {
  let commits = 0;
  let waited = 0;
  let skipped = 0;
  let slipped = 0;
  vp.innerHTML = `
    <pre style="margin:0;padding:8px 10px;border:1px solid var(--casebook-border);border-radius:8px;font-size:12px;overflow:auto;"><code># .husky/pre-commit
${mode === 'fixed' ? 'npx lint-staged\n# tsc and tests run in CI' : 'npm run lint && npm run typecheck && npm test'}</code></pre>
    <button type="button" data-commit style="${BTN}font-weight:600;margin-top:8px;">Commit 3 changed files</button>
    <div data-bar aria-hidden="true" style="height:8px;margin-top:8px;border-radius:4px;background:var(--casebook-border);overflow:hidden;"><div style="height:100%;width:0;background:currentColor;"></div></div>
    <pre data-log aria-label="Hook output" style="margin:8px 0 0;padding:8px 10px;min-height:48px;border:1px solid var(--casebook-border);border-radius:8px;font-size:12px;line-height:1.5;white-space:pre-wrap;"></pre>
    <div data-out role="status" style="margin-top:6px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></div>`;

  const $ = (s) => vp.querySelector(s);
  const btn = $('[data-commit]');
  const out = $('[data-out]');
  const log = $('[data-log]');
  const bar = $('[data-bar] > div');
  btn.addEventListener('click', () => {
    commits += 1;
    const bypass = mode === 'broken' && commits > PATIENCE;
    const steps = bypass ? [] : STEPS[mode];
    const total = steps.reduce((n, [, s]) => n + s, 0);
    if (bypass) { skipped += 1; slipped += 1; }
    waited += total;
    log.textContent = bypass
      ? '$ git commit --no-verify -m "wip"\nhooks skipped'
      : `$ git commit -m "change ${commits}"\n` + steps.map(([name, s]) => `✓ ${name} (${s} s)`).join('\n');
    bar.style.transition = 'none';
    bar.style.width = '0';
    btn.disabled = true;
    requestAnimationFrame(() => {
      bar.style.transition = PRM ? 'none' : `width ${Math.min(1.6, 0.2 + total / 80)}s linear`;
      bar.style.width = '100%';
    });
    setTimeout(() => {
      btn.disabled = false;
      out.innerHTML = `Commits: ${commits} · time in hooks: <strong style="color:${waited > 60 ? BAD : OK};">${waited.toFixed(1)} s</strong> · skipped with --no-verify: <strong style="color:${skipped ? BAD : OK};">${skipped}</strong>${slipped ? ` · <strong style="color:${BAD};">unchecked commits reaching CI: ${slipped}</strong>` : ''}${bypass && skipped === 1 ? '<br>After two slow commits, the developer stopped waiting.' : ''}`;
    }, PRM ? 0 : Math.min(1600, 200 + total * 12));
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
