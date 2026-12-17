import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const TABS = 8;
const MAX_H1 = 6;
let runs = 0;
let stop = () => {};

// One simulated tab per slot. The fixed version queues on a real Web Lock.
export function openTabs(fixed, locks, onChange) {
  const name = `casebook-stream-${++runs}`;
  const tabs = Array.from({ length: TABS }, (_, i) => ({ id: i + 1, open: true, leads: false, stream: false, sounds: 0 }));
  if (!fixed) tabs.forEach((t, i) => { t.stream = i < MAX_H1; });
  else {
    tabs.forEach((t) => {
      const ctl = new AbortController();
      t.close = () => { t.open = false; t.leads = false; t.stream = false; ctl.abort(); if (t.release) t.release(); };
      locks.request(name, { signal: ctl.signal }, () => new Promise((resolve) => {
        t.release = resolve;
        if (!t.open) { resolve(); return; }
        t.leads = true;
        t.stream = true;
        onChange();
      })).catch(() => {});
    });
  }
  return {
    tabs,
    message() {
      tabs.forEach((t) => { if (fixed ? t.leads : t.stream) t.sounds++; });
    },
    closeLeader() {
      const t = tabs.find((x) => x.leads);
      if (t) t.close();
    },
    stop() { if (fixed) tabs.forEach((t) => t.close()); },
  };
}

function setup(vp, mode) {
  stop();
  const fixed = mode === 'fixed';
  if (fixed && !navigator.locks) {
    vp.innerHTML = '<p style="margin:0;font-size:13px;">This version needs the Web Locks API, which this browser or page does not offer.</p>';
    stop = () => {};
    return;
  }
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">One person has a support inbox open in ${TABS} tabs, over HTTP/1.1. ${fixed ? 'Every tab asks for the same Web Lock. The browser gives it to one, and only that tab opens the stream and passes messages on.' : 'Every tab opens its own event stream and plays its own sound.'}</p>
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;">
      <button type="button" data-run style="${BTN}font-weight:600;">Open ${TABS} tabs, get a message</button>
      ${fixed ? `<button type="button" data-close style="${BTN}" hidden>Close the tab with the stream</button>` : ''}
    </div>
    <ul data-tabs role="list" aria-label="Open tabs" style="list-style:none;padding:0;margin:8px 0 0;display:grid;grid-template-columns:repeat(auto-fill,minmax(7.5rem,1fr));gap:6px;"></ul>
    <div data-out role="status" style="margin-top:8px;font-size:13px;line-height:1.6;"></div>`;
  const list = vp.querySelector('[data-tabs]');
  const out = vp.querySelector('[data-out]');
  const closeBtn = vp.querySelector('[data-close]');
  let app = null;
  let said = '';
  const draw = () => {
    if (!app) return;
    list.innerHTML = app.tabs.map((t) => {
      const [text, color] = !t.open ? ['closed', 'var(--casebook-ink-muted)'] : t.stream ? [fixed ? 'has the stream' : 'own stream', fixed ? OK : 'inherit'] : fixed ? ['gets messages from it', 'inherit'] : ['no connection left', BAD];
      return `<li style="padding:6px 8px;border:1px solid var(--casebook-border);border-radius:6px;font-size:12px;line-height:1.4;"><strong>Tab ${t.id}</strong><br><span style="color:${color};">${text}</span></li>`;
    }).join('');
    const streams = app.tabs.filter((t) => t.stream).length;
    const sounds = app.tabs.reduce((n, t) => n + t.sounds, 0);
    out.innerHTML = fixed
      ? `<strong style="color:${OK};">${streams} ${streams === 1 ? 'stream' : 'streams'}, ${sounds} ${sounds === 1 ? 'sound' : 'sounds'} for one message, ${MAX_H1 - streams} connections free.</strong> ${said}`
      : `<strong style="color:${BAD};">${streams} streams, ${sounds} sounds for one message, 0 connections free.</strong> HTTP/1.1 allows ${MAX_H1} connections per site, so ${TABS - streams} tabs get no messages, and every other request on the site waits for a connection that never frees up.`;
  };
  vp.querySelector('[data-run]').addEventListener('click', async () => {
    stop();
    said = '';
    app = openTabs(fixed, navigator.locks, draw);
    stop = app.stop;
    if (fixed) await new Promise((r) => setTimeout(r, 60));
    app.message();
    if (closeBtn) closeBtn.hidden = false;
    draw();
  });
  if (closeBtn) closeBtn.addEventListener('click', async () => {
    const before = app.tabs.find((t) => t.leads);
    const t0 = performance.now();
    app.closeLeader();
    while (app.tabs.some((t) => t.open) && !app.tabs.some((t) => t.leads) && performance.now() - t0 < 1000) await new Promise((r) => setTimeout(r, 1));
    const next = app.tabs.find((t) => t.leads);
    said = next ? `Tab ${before.id} closed, and the browser handed the lock to tab ${next.id} in ${Math.max(1, Math.round(performance.now() - t0))} ms.` : 'Every tab is closed.';
    if (!app.tabs.some((t) => t.open)) closeBtn.hidden = true;
    draw();
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
