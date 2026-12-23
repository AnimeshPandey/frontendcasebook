import { h, fill, intake, run, size } from './shared.mjs';

const root = document.querySelector('[data-tool="fixtures"]');
const $ = (s) => root.querySelector(s);
const SHOW = 20000;
let all = [];

function variant(v, i) {
  const text = JSON.stringify(v.data, null, 2);
  const id = `fx-${i}`;
  return h('li', { class: 'tool-finding' },
    h('h2', { class: 'tool-finding__title', id }, v.name),
    h('p', { class: 'tool-note' }, v.about),
    h('div', { class: 'tool-samples' }, h('button', { type: 'button', class: 'btn btn--ghost', 'data-copy': i, 'aria-describedby': id }, 'Copy')),
    h('details', { class: 'tool-more' },
      h('summary', {}, `Show the JSON (${size(new Blob([text]).size)})`),
      h('pre', { class: 'tool-code', tabindex: '0' }, text.length > SHOW ? `${text.slice(0, SHOW)}\n…` : text),
      text.length > SHOW ? h('p', { class: 'tool-note' }, 'Cut short here; Copy and Download give all of it.') : null));
}

root.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-copy]');
  if (!b) return;
  const v = all[Number(b.dataset.copy)];
  try {
    await navigator.clipboard.writeText(JSON.stringify(v.data, null, 2));
    $('[data-copied]').textContent = `Copied "${v.name}".`;
  } catch {
    $('[data-copied]').textContent = 'This browser did not allow copying. Use Download instead.';
  }
});

$('[data-download]').addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([JSON.stringify(Object.fromEntries(all.map((v) => [v.name, v.data])), null, 2)], { type: 'application/json' }));
  const a = h('a', { href: url, download: 'worst-cases.json' });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  $('[data-copied]').textContent = 'Downloaded worst-cases.json.';
});

intake(root, async (data) => {
  all = await run('fixtures', data);
  fill($('[data-variants]'), all.map(variant));
  fill($('[data-copied]'));
  $('[data-out]').hidden = false;
  return `Built ${all.length} worst-case versions.`;
});
