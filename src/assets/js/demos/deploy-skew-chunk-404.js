import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const STEP = 450;

const BROKEN = [
  ['10:00', 'Your tab loads v1: <code>main.v1.js</code>. Settings is a lazy route in <code>settings.v1.js</code>.'],
  ['10:20', 'Deploy v2. The CDN now holds only v2 files, so <code>settings.v1.js</code> is gone.'],
  ['10:24', 'You open Settings. <code>import("/assets/settings.v1.js")</code> returns 404.', 'bad'],
  ['10:24', 'TypeError: Failed to fetch dynamically imported module. Settings stays blank.', 'bad'],
];
const FIXED = [
  ['10:00', 'Your tab loads v1: <code>main.v1.js</code>. Settings is a lazy route in <code>settings.v1.js</code>.'],
  ['10:20', 'Deploy v2. The v1 files stay on the CDN for an hour.'],
  ['10:24', 'You open Settings. <code>settings.v1.js</code> returns 200, and the tab keeps working on v1.', 'ok'],
  ['10:25', 'The tab checks <code>/version.json</code> every 5 minutes: v2 is out, this tab runs v1.'],
  ['10:31', 'You open Billing. Because a new version is out, this navigation is a full page load, and the tab is now on v2.', 'ok'],
];

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  const steps = fixed ? FIXED : BROKEN;
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">A tab opened before a deploy, then used after it. ${fixed ? 'Old assets are kept for an hour and the tab polls for new versions.' : 'Each deploy replaces every file on the CDN.'}</p>
    <button type="button" data-run style="${BTN}font-weight:600;margin-top:8px;">Deploy, then keep using the tab</button>
    <ol data-log role="list" style="list-style:none;padding:0;margin:8px 0 0;display:grid;gap:4px;font-size:12.5px;line-height:1.5;"></ol>
    <div data-out role="status" style="margin-top:6px;font-size:13px;line-height:1.6;"></div>`;
  const $ = (s) => vp.querySelector(s);
  $('[data-run]').addEventListener('click', () => {
    const run = (vp._run = Symbol());
    $('[data-log]').replaceChildren();
    $('[data-out]').textContent = '';
    steps.forEach(([time, text, tone], i) => {
      setTimeout(() => {
        if (vp._run !== run) return;
        const li = document.createElement('li');
        li.style.cssText = `display:grid;grid-template-columns:3rem 1fr;gap:8px;${tone === 'bad' ? `color:${BAD};font-weight:600;` : tone === 'ok' ? `color:${OK};` : ''}`;
        li.innerHTML = `<span style="font-variant-numeric:tabular-nums;color:var(--casebook-ink-muted);">${time}</span><span>${text}</span>`;
        $('[data-log]').append(li);
        if (i === steps.length - 1) {
          $('[data-out]').innerHTML = fixed
            ? `<strong style="color:${OK};">No failed loads.</strong> The tab finished its work on v1 and moved to v2 on a navigation, so nothing typed into a form was lost.`
            : `<strong style="color:${BAD};">Settings failed to load.</strong> Every tab opened before 10:20 breaks the same way on its next lazy route.`;
        }
      }, i * STEP);
    });
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
