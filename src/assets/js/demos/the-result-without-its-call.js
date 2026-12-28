import { wireToggleDemo } from './_demo-utils.js';
import { status } from './kit/kit.js';

export const HISTORY = [
  { type: 'person', text: 'Where is order 1042?', tokens: 100 },
  { type: 'call', text: 'look up order 1042', tokens: 300 },
  { type: 'result', text: 'the order record', tokens: 2000 },
  { type: 'reply', text: 'It left on Monday.', tokens: 200 },
  { type: 'person', text: 'And order 1043?', tokens: 50 },
  { type: 'call', text: 'look up order 1043', tokens: 100 },
  { type: 'result', text: 'the order record', tokens: 300 },
  { type: 'reply', text: 'It ships today.', tokens: 150 },
];
export const BUDGETS = { tiny: 400, normal: 2800, roomy: 4000 };

export function play({ turns, budget = BUDGETS.normal }) {
  let kept;
  if (turns) {
    let start = HISTORY.length;
    let size = 0;
    for (let i = HISTORY.length - 1; i >= 0; i--) {
      size += HISTORY[i].tokens;
      if (size > budget) break;
      if (HISTORY[i].type === 'person') start = i;
    }
    kept = HISTORY.slice(start);
  } else {
    kept = [...HISTORY];
    while (kept.reduce((sum, message) => sum + message.tokens, 0) > budget) kept.shift();
  }
  const orphan = kept.some((message, i) => message.type === 'result' && kept[i - 1]?.type !== 'call');
  return { kept, orphan };
}

export function initDemo(root) {
  let size = 'normal';
  let turns = false;

  const draw = (vp) => {
    if (!vp.querySelector('[data-out]')) {
      vp.innerHTML = `
        <div><label class="dk-check"><input type="checkbox" data-flag="roomy"> <span>Roomy budget</span></label></div>
        <div><label class="dk-check dk-m-t6"><input type="checkbox" data-flag="tiny"> <span>Tiny budget</span></label></div>
        <div class="dk-mt-10 dk-fs-13 dk-lh-15" data-out></div>`;
      vp.addEventListener('change', (event) => {
        const flag = event.target.dataset?.flag;
        if (!(flag in BUDGETS)) return;
        size = event.target.checked ? flag : 'normal';
        vp.querySelectorAll('[data-flag]').forEach((box) => { box.checked = box.dataset.flag === size; });
        draw(vp);
      });
    }
    const { kept, orphan } = play({ turns, budget: BUDGETS[size] });
    let verdict = status('The request is accepted.', 'ok');
    if (kept[0]?.type !== 'person') verdict = status('No pair is split, but the question is gone.', 'bad');
    if (orphan) verdict = status('Rejected: a tool result has no call.', 'bad');
    if (!kept.length) verdict = status('Nothing fits. The program has to shorten something.', 'bad');
    vp.querySelector('[data-out]').innerHTML = `
      <p class="dk-m-0">Budget: ${BUDGETS[size]} tokens</p>
      <ul class="dk-m-t6 dk-p-0 dk-list-none">${kept
        .map((message) => `<li class="dk-p-6-0 dk-border-t dk-break-word"><strong>${message.type}</strong> ${message.text} (${message.tokens})</li>`)
        .join('')}</ul>
      <p class="dk-m-0 dk-mt-10" role="status">${verdict}</p>`;
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => { turns = false; draw(vp); },
    renderFixed: (vp) => { turns = true; draw(vp); },
  });
}
