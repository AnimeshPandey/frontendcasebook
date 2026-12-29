import { wireToggleDemo } from './_demo-utils.js';
import { status } from './kit/kit.js';

const REPORT_ENDS = 30;
const ASKS = 5;
const LIMIT = 2;
const PAUSE = 10;
const READS = [6, 12, 18];

// Times are seconds. While the change waits for the table, a read that arrives waits behind it.
export function play({ limit, report = true }) {
  const free = report ? REPORT_ENDS : 0;
  const waits = [];
  let asked = ASKS;
  let added;
  while (added === undefined) {
    const start = Math.max(asked, free);
    if (!limit || start - asked <= LIMIT) {
      waits.push({ from: asked, to: start, gotIt: true });
      added = start;
    } else {
      waits.push({ from: asked, to: asked + LIMIT, gotIt: false });
      asked += LIMIT + PAUSE;
    }
  }
  const reads = READS.map((at) => {
    const queue = waits.find((w) => at >= w.from && at < w.to);
    return { at, waited: queue ? queue.to - at : 0 };
  });
  return { waits, reads, added };
}

export function initDemo(root) {
  let report = true;
  let limit = false;

  const draw = (vp) => {
    if (!vp.querySelector('[data-out]')) {
      vp.innerHTML = `
        <div><label class="dk-check"><input type="checkbox" data-flag="report" checked> <span>A thirty second report is reading the table</span></label></div>
        <div class="dk-mt-10 dk-fs-13 dk-lh-15" data-out></div>`;
      vp.addEventListener('change', (event) => {
        if (event.target.dataset?.flag !== 'report') return;
        report = event.target.checked;
        draw(vp);
      });
    }
    const { waits, reads, added } = play({ limit, report });
    const worst = Math.max(...reads.map((read) => read.waited));
    const tries = waits.length === 1 ? '1 try' : `${waits.length} tries`;
    vp.querySelector('[data-out]').innerHTML = `
      <p class="dk-m-0">The change asks for the table at ${ASKS} s and gets it at ${added} s, after ${tries}.</p>
      <ul class="dk-m-0 dk-mt-10">${reads.map((read) => `<li>Order opened at ${read.at} s waits ${read.waited} s.</li>`).join('')}</ul>
      <p class="dk-m-0 dk-mt-10" role="status">${worst > LIMIT ? status(`A customer waited ${worst} seconds.`, 'bad') : status(`No customer waited more than ${worst} s.`, 'ok')}</p>`;
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => { limit = false; draw(vp); },
    renderFixed: (vp) => { limit = true; draw(vp); },
  });
}
