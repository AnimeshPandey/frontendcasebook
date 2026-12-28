import { wireToggleDemo } from './_demo-utils.js';
import { status } from './kit/kit.js';

// Positions mean: refunds, delivery, passwords, invoices.
const PAGES = [
  { title: 'Refunds', text: [3, 0, 0, 1] },
  { title: 'Delivery times', text: [0, 3, 0, 0] },
  { title: 'Reset a password', text: [0, 0, 3, 0] },
  { title: 'Invoices', text: [1, 0, 0, 3] },
  { title: 'Gift card returns (new)', text: [3, 1, 0, 0], added: true },
];
const QUESTION = [1, 0, 0, 0];

const oldModel = (v) => [...v];
const newModel = (v) => [v[2], v[3], v[1], v[0]]; // the same facts, in other positions

const cosine = (a, b) => a.reduce((sum, x, i) => sum + x * b[i], 0) / (Math.hypot(...a) * Math.hypot(...b));

/** The top two pages for a refund question after the upgrade. */
export function play({ rebuilt, same = true }) {
  const current = same ? newModel : (v) => [...newModel(v), 0];
  const rows = PAGES.map((page) => ({ title: page.title, vector: (rebuilt || page.added ? current : oldModel)(page.text) }));
  const query = current(QUESTION);
  if (rows.some((row) => row.vector.length !== query.length)) return { error: 'different vector dimensions', top: [] };
  const top = rows
    .map((row) => ({ title: row.title, score: cosine(query, row.vector) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 2);
  return { error: null, top };
}

export function initDemo(root) {
  let same = true;
  let rebuilt = true;

  const draw = (vp) => {
    if (!vp.querySelector('[data-out]')) {
      vp.innerHTML = `
        <div><label class="dk-check"><input type="checkbox" data-flag="same" checked> <span>Both models write vectors of the same length</span></label></div>
        <div class="dk-mt-10 dk-fs-13 dk-lh-15" data-out></div>`;
      vp.addEventListener('change', (event) => {
        if (event.target.dataset?.flag !== 'same') return;
        same = event.target.checked;
        draw(vp);
      });
    }
    const r = play({ rebuilt, same });
    const answers = r.top.map((hit) => `<li>${hit.title}, score ${hit.score.toFixed(2)}</li>`).join('');
    const good = r.top[0]?.title === 'Refunds';
    vp.querySelector('[data-out]').innerHTML = `
      <p class="dk-m-0">Question: <strong>how do I get my money back?</strong></p>
      ${r.error ? '' : `<ol class="dk-m-0">${answers}</ol>`}
      <p class="dk-m-0 dk-mt-10" role="status">${r.error ? status(`The search fails: ${r.error}.`, 'bad') : good ? status('The refunds page comes first.', 'ok') : status(`No error, and the top answer is ${r.top[0].title}.`, 'bad')}</p>`;
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => { rebuilt = false; draw(vp); },
    renderFixed: (vp) => { rebuilt = true; draw(vp); },
  });
}
