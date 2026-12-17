import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
export const BROWSERS = 100;
export const TIMES = [{ h: 0, label: 'the fix deploys' }, { h: 0.25, label: '15 minutes later' }, { h: 1, label: '1 hour later' }, { h: 8, label: '8 hours later' }, { h: 24, label: '1 day later' }, { h: 72, label: '3 days later' }, { h: 168, label: '1 week later' }];
const CHECK = 5 / 60;

function rng(a) {
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const FLEET = (() => {
  const r = rng(135);
  const wait = (mean) => -Math.log(1 - r()) * mean;
  return Array.from({ length: BROWSERS }, () => {
    const stay = [1, 8, 60][r() < 0.5 ? 0 : r() < 0.6 ? 1 : 2];
    const worker = r() < 0.7;
    const firstCheck = r() * CHECK;
    const visits = [{ open: 0, close: wait(stay) }];
    for (let i = 0; i < 12; i++) { const open = visits[i].close + 2 + wait(22); visits.push({ open, close: open + wait(stay) }); }
    return { worker, firstCheck, visits };
  });
})();

/* When a browser first runs the fixed build, in hours after the fix deploys. */
export function fixedAt(b, { check, replace }) {
  const [now, next, after] = b.visits;
  if (!b.worker) return check && now.close > b.firstCheck ? b.firstCheck : next.open;
  if (check && replace) {
    for (const v of b.visits) {
      const first = v.open + b.firstCheck;
      const done = v === now ? first + CHECK : first;
      if (v.close > done) return done;
      if (v !== now || v.close > first) return b.visits[b.visits.indexOf(v) + 1].open;
    }
  }
  return after.open;
}
export const still = (t, opts) => FLEET.map((b) => fixedAt(b, opts) > t);
export const count = (t, opts) => still(t, opts).filter(Boolean).length;

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  let replace = true;
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">${BROWSERS} browsers are running a build that leaks access tokens. You deploy the fix. ${FLEET.filter((b) => b.worker).length} of them have a service worker that shows the saved copy of the app first. ${fixed ? 'Every tab asks the server every 5 minutes if its build has been withdrawn, and reloads if it has.' : 'Nothing tells the open tabs.'}</p>
    ${fixed ? `<label style="display:flex;gap:8px;align-items:center;min-height:40px;margin-top:4px;font-size:13px;"><input type="checkbox" data-sw checked style="width:18px;height:18px;flex:none;"> Also ship a service worker that takes over at once</label>` : ''}
    <label style="display:block;margin-top:8px;font-size:13px;">Time: <strong data-when></strong>
      <input type="range" data-t min="0" max="${TIMES.length - 1}" value="0" style="display:block;width:100%;height:32px;margin:4px 0 0;accent-color:var(--casebook-accent);"></label>
    <div data-grid aria-hidden="true" style="display:grid;grid-template-columns:repeat(20,1fr);gap:3px;margin-top:8px;"></div>
    <p data-out role="status" style="margin:8px 0 0;font-size:13px;line-height:1.5;"></p>`;
  const $ = (s) => vp.querySelector(s);
  const render = () => {
    const t = TIMES[$('[data-t]').value];
    const opts = { check: fixed, replace: fixed && replace };
    const on = still(t.h, opts).sort((a, b) => b - a);
    const n = on.filter(Boolean).length;
    $('[data-when]').textContent = t.label;
    $('[data-t]').setAttribute('aria-valuetext', t.label);
    $('[data-grid]').innerHTML = on.map((bad) => `<span style="aspect-ratio:1;border-radius:2px;background:${bad ? BAD : 'transparent'};border:1px solid ${bad ? BAD : OK};"></span>`).join('');
    const why = !fixed ? 'Open tabs keep it, and the service worker shows the old copy again on the next visit.'
      : replace ? 'The first reload installs the new worker, and the second one loads the fix. The rest closed the tab before that, and get the fix when they come back.'
        : 'Tabs with a service worker reload into the same saved copy, every 5 minutes.';
    $('[data-out]').innerHTML = `<strong style="color:${n ? BAD : OK};">${n} of ${BROWSERS} would still run the bad build.</strong> ${t.h ? (n ? why : 'Everyone has the fix.') : ''}`;
  };
  $('[data-t]').addEventListener('input', render);
  $('[data-sw]')?.addEventListener('change', (e) => { replace = e.target.checked; render(); });
  render();
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
