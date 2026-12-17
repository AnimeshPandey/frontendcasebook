import { wireToggleDemo, PRM } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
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
    <button type="button" data-load style="${BTN}font-weight:600;">Load the product page</button>
    <div data-track style="position:relative;height:96px;margin:10px 8px 0;">
      <div style="position:absolute;left:0;right:0;top:41px;height:2px;background:var(--casebook-border);"></div>
      ${p.x.map((x, i) => `<span aria-hidden="true" style="position:absolute;left:${x}%;top:35px;width:14px;height:14px;margin-left:${i === 0 ? 0 : i === 2 ? -14 : -7}px;border-radius:50%;background:var(--casebook-ink);"></span><span style="position:absolute;${i === 2 ? 'right:0;text-align:end;' : `left:${x}%;`}${i === 1 ? 'top:0;transform:translateX(-50%);text-align:center;' : 'top:56px;'}font-size:11.5px;line-height:1.3;width:104px;">${p.names[i].replace(', ', ',<br>')}</span>`).join('')}
      <span data-dot aria-hidden="true" style="position:absolute;left:0;top:36px;width:12px;height:12px;border-radius:50%;background:var(--casebook-accent);opacity:0;"></span>
    </div>
    <ol data-log style="margin:6px 0 0;padding-inline-start:20px;font-size:12.5px;line-height:1.6;"></ol>
    <div data-out role="status" style="margin-top:6px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></div>`;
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
      if (label) $('[data-log]').insertAdjacentHTML('beforeend', `<li>${label}: ${label.startsWith('Query') ? `${ms * 2} ms round trip` : `${ms} ms`} <span style="color:var(--casebook-ink-faint);">(at ${t} ms)</span></li>`);
    }
    dot.style.opacity = '0';
    $('[data-out]').innerHTML = mode === 'fixed'
      ? `<strong style="color:${OK};">First byte after ${ttfb} ms.</strong> One long trip to Virginia, then three ${p.query * 2} ms queries right next to the database.`
      : `<strong style="color:${BAD};">First byte after ${ttfb} ms.</strong> The function was ${p.hop} ms from you, but each of the three queries crossed the Pacific and back, one after another.`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
