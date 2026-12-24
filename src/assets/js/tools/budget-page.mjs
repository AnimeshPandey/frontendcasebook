import { h, fill } from './shared.mjs';
import { lighthouserc } from './budget.mjs';

const root = document.querySelector('[data-tool="budget"]');
const $ = (s) => root.querySelector(s);
const THROTTLE = {
  mobile: 'Lighthouse simulates a mid-tier phone on a slow 4G connection: 150 ms round trips, 1,638.4 Kbps and a CPU four times slower.',
  desktop: 'Lighthouse simulates a desktop on a fast connection: 40 ms round trips, 10,240 Kbps and no CPU slowdown.',
};
let text = '';

function read() {
  const o = {};
  for (const el of root.querySelectorAll('[data-k]')) {
    if (el.type === 'radio' && !el.checked) continue;
    o[el.dataset.k] = el.value;
  }
  return o;
}

function draw() {
  const o = read();
  const { config, warnings } = lighthouserc(o);
  text = `${JSON.stringify(config, null, 2)}\n`;
  $('[data-json]').textContent = text;
  $('[data-throttle]').textContent = THROTTLE[o.preset];
  $('[data-warn-section]').hidden = !warnings.length;
  fill($('[data-warnings]'), warnings.map((w) => h('li', {}, w.text)));
  const n = Object.keys(config.ci.assert.assertions).length;
  const pages = config.ci.collect.url.length;
  $('[data-status]').textContent = !n ? 'No budgets yet. Fill in at least one; an empty field is skipped.' : `${n} ${n === 1 ? 'budget' : 'budgets'} on ${pages} ${pages === 1 ? 'page' : 'pages'}, ${config.ci.collect.numberOfRuns} ${config.ci.collect.numberOfRuns === 1 ? 'run' : 'runs'} each${warnings.length ? `, ${warnings.length} worth a second look` : ''}.`;
}

$('[data-form]').addEventListener('input', draw);
$('[data-form]').addEventListener('submit', (e) => e.preventDefault());
$('[data-copy]').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(text);
    $('[data-copied]').textContent = 'Copied lighthouserc.json.';
  } catch {
    $('[data-copied]').textContent = 'Could not copy. Select the text and copy it by hand.';
  }
});
$('[data-download]').addEventListener('click', () => {
  const a = h('a', { href: URL.createObjectURL(new Blob([text], { type: 'application/json' })), download: 'lighthouserc.json' });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 0);
});
draw();
