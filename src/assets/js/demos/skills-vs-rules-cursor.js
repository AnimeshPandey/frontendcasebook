import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const CORE = [['project-basics', 250], ['commit-messages', 300]];
const SKILLS = [
  ['react-components', 900, 'react component props hooks tsx'],
  ['storybook', 700, 'storybook story stories'],
  ['testing', 1100, 'test tests vitest'],
  ['db-migrations', 1200, 'migration database column schema'],
  ['api-clients', 800, 'api fetch client endpoint'],
  ['i18n', 600, 'translation copy locale'],
  ['accessibility', 900, 'accessibility aria keyboard focus'],
  ['css-tokens', 700, 'css token colour theme'],
  ['performance', 800, 'performance bundle slow'],
  ['security', 1000, 'auth token secret security'],
  ['docs-style', 500, 'readme docs documentation typo'],
  ['analytics-events', 600, 'analytics event tracking'],
];
const CONFLICTS = [['react-components', 'storybook', 'react-components says "default exports"; storybook says "named exports only"'], ['testing', 'performance', 'testing says "mock every fetch"; performance says "measure against the real API"']];
const TASKS = ['Fix a typo in the README', 'Add a Storybook story for the Button component', 'Write a migration that adds a column'];
const words = (s) => s.toLowerCase().match(/[a-z0-9]+/g);

function load(fixed, task) {
  if (!fixed) return [...CORE, ...SKILLS.map(([n, t]) => [n, t])];
  const w = words(task);
  return [...CORE, ...SKILLS.filter(([, , desc]) => desc.split(' ').some((d) => w.includes(d))).map(([n, t]) => [n, t])];
}

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">${fixed ? 'Two short rules always apply. Twelve skills each have a one-line description, and only the ones that match the task are loaded.' : 'The team has 14 rule files, all set to always apply.'} Pick a task to see what goes into the agent's context.</p>
    <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;">${TASKS.map((t, i) => `<button type="button" data-task="${i}" style="${BTN}">${t}</button>`).join('')}</div>
    <div data-out role="status" style="margin-top:8px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></div>`;
  const $ = (s) => vp.querySelector(s);

  vp.querySelectorAll('[data-task]').forEach((b) => b.addEventListener('click', () => {
    const task = TASKS[+b.dataset.task];
    const loaded = load(fixed, task);
    const names = loaded.map(([n]) => n);
    const tokens = loaded.reduce((a, [, t]) => a + t, 0);
    // ponytail: the fixed setup merged the clashing rules when they became skills
    const clashes = fixed ? [] : CONFLICTS.filter(([a, c]) => names.includes(a) && names.includes(c));
    $('[data-out]').innerHTML = `<strong>Task:</strong> ${task}<br><strong>Loaded (${loaded.length}):</strong> ${names.join(', ')}<br>
      <strong style="color:${tokens > 3000 ? BAD : OK};">About ${tokens.toLocaleString('en-GB')} tokens of instructions</strong> on every request for this task.${clashes.length ? `<br><strong style="color:${BAD};">${clashes.length} pairs of rules that contradict each other:</strong> ${clashes.map((c) => c[2]).join('; ')}.` : ''}`;
  }));
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
