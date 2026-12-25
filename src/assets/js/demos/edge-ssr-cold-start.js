import { wireToggleDemo, PRM } from './_demo-utils.js';

const SCALE = 2;
const QUERIES = ['product', 'price', 'stock'];

const PLANS = {
  broken: { names: ['You, Sydney', 'Edge function, Sydney', 'Database, Virginia'], x: [0, 14, 100], hop: 10, query: 100 },
  fixed: { names: ['You, Sydney', 'Function, Virginia', 'Database, Virginia'], x: [0, 84, 100], hop: 100, query: 1 },
};

function steps(p) {
  const s = [[0, 1, p.hop, 'Request reaches the function']];
  for (const q of QUERIES) s.push([1, 2, p.query, `Query: ${q}`], [2, 1, p.query, '']);
  s.push([1, 1, 30, 'Render the HTML'], [1, 0, p.hop, 'First byte reaches you']);
  return s;
}

function setup(vp, mode) {
  const p = PLANS[mode];
  const plan = steps(p);
  const ttfb = plan.reduce((a, s) => a + s[2], 0);
  vp.innerHTML = `
    <button class="dk-btn" type="button" data-load>Load the product page</button>
    <div class="dk-relative dk-h-96 dk-m-10-8-0" data-track>
      <div class="dk-absolute dk-left-0 dk-right-0 dk-top-41 dk-h-2 dk-bg-border"></div>
      ${p.x.map((x, i) => `<span class="dk-absolute dk-top-35 dk-w-14 dk-h-14 dk-r-full dk-bg-ink" aria-hidden="true" style="left:${x}%;margin-left:${i === 0 ? 0 : i === 2 ? -14 : -7}px;"></span><span class="dk-absolute dk-lh-1-3 dk-w-104" style="${i === 2 ? 'right:0;text-align:end;' : `left:${x}%;`}${i === 1 ? 'top:0;transform:translateX(-50%);text-align:center;' : 'top:56px;'}font-size:11.5px;">${p.names[i].replace(', ', ',<br>')}</span>`).join('')}
      <span class="dk-absolute dk-left-0 dk-top-36 dk-w-12 dk-h-12 dk-r-full dk-bg-accent dk-opacity-0" data-dot aria-hidden="true"></span>
    </div>
    <ol class="dk-m-t6 dk-p-is-20 dk-fs-12-5 dk-lh-16" data-log></ol>
    <div class="dk-mt-6 dk-fs-13 dk-lh-16 dk-ink" data-out role="status"></div>`;
  const $ = (s) => vp.querySelector(s);
  const track = $('[data-track]');
  const dot = $('[data-dot]');
  const px = (i) => (track.clientWidth - 12) * p.x[i] / 100;

  $('[data-load]').addEventListener('click', async () => {
    const run = (vp._run = Symbol());
    $('[data-log]').innerHTML = '';
    $('[data-out]').textContent = 'Loading…';
    let t = 0;
    for (const [a, b, ms, label] of plan) {
      t += ms;
      if (!PRM && a !== b) {
        dot.style.opacity = '1';
        await dot.animate([{ transform: `translateX(${px(a)}px)` }, { transform: `translateX(${px(b)}px)` }], { duration: Math.max(ms * SCALE, 40), fill: 'forwards' }).finished;
      } else if (!PRM) {
        await new Promise((ok) => setTimeout(ok, ms * SCALE));
      }
      if (vp._run !== run) return;
      if (label) $('[data-log]').insertAdjacentHTML('beforeend', `<li>${label}: ${label.startsWith('Query') ? `${ms * 2} ms round trip` : `${ms} ms`} <span class="dk-faint">(at ${t} ms)</span></li>`);
    }
    dot.style.opacity = '0';
    $('[data-out]').innerHTML = mode === 'fixed'
      ? `<strong class="dk-ok">First byte after ${ttfb} ms.</strong> One long trip to Virginia, then three ${p.query * 2} ms queries right next to the database.`
      : `<strong class="dk-bad">First byte after ${ttfb} ms.</strong> The function was ${p.hop} ms from you, but each of the three queries crossed the Pacific and back, one after another.`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
