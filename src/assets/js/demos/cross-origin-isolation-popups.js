import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';

export const EMBEDS = [
  { name: 'App script', origin: 'same' },
  { name: 'Photos from the image CDN', origin: 'cross', fix: { corp: true }, how: 'CDN sends Cross-Origin-Resource-Policy' },
  { name: 'Web font', origin: 'cross', cors: true },
  { name: 'Analytics script', origin: 'cross', fix: { cors: true }, how: 'crossorigin attribute, vendor already sends CORS' },
  { name: 'User avatars', origin: 'cross', fix: { corp: true }, how: 'uploads host sends Cross-Origin-Resource-Policy' },
  { name: 'Help video iframe', origin: 'cross', frame: true, fix: { credentialless: true }, how: 'credentialless attribute on the iframe' },
];
export const FLOWS = [
  { name: 'Sign-in popup', how: 'redirect and come back' },
  { name: 'Payment popup', how: 'redirect and come back' },
];

// COEP: require-corp, for one embed.
export const loads = (e) => e.origin === 'same' || Boolean(e.cors || (e.frame ? e.credentialless : e.corp));

export function page(fixed) {
  const embeds = EMBEDS.map((e) => ({ ...e, ...(fixed ? e.fix : {}) })).map((e) => ({ ...e, ok: loads(e) }));
  const flows = FLOWS.map((f) => ({ ...f, ok: fixed }));
  return { embeds, flows, blocked: embeds.filter((e) => !e.ok).length, broken: flows.filter((f) => !f.ok).length };
}

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">A photo editor wants its WebAssembly filter to run on 8 threads, which needs <code>SharedArrayBuffer</code>, so the page has to be cross-origin isolated. ${fixed ? 'The team isolated the editor route only, after fixing each embed that the report-only headers listed.' : 'The team added both headers to every page of the site.'}</p>
    <pre style="margin:8px 0 0;padding:8px 10px;border:1px solid var(--casebook-border);border-radius:6px;font-size:12px;white-space:pre-wrap;overflow-wrap:anywhere;">Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp</pre>
    <button type="button" data-run style="${BTN}font-weight:600;margin-top:8px;">Load the editor</button>
    <div data-out role="status" style="margin-top:8px;font-size:13px;line-height:1.6;"></div>`;
  vp.querySelector('[data-run]').addEventListener('click', () => {
    const p = page(fixed);
    const row = (x, good, bad) => `<li style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:0 8px;"><span>${x.name}</span><span style="color:${x.ok ? OK : BAD};">${x.ok ? good : bad}</span>${fixed && x.how ? `<span style="grid-column:1/-1;font-size:12px;color:var(--casebook-ink-muted);overflow-wrap:anywhere;">${x.how}</span>` : ''}</li>`;
    vp.querySelector('[data-out]').innerHTML = `
      <p style="margin:0 0 4px;"><code>crossOriginIsolated</code> is now true: the filter gets its 8 threads.</p>
      <ul role="list" style="list-style:none;padding:0;margin:0;display:grid;gap:4px;">
        ${p.embeds.map((e) => row(e, 'loads', 'blocked')).join('')}
        ${p.flows.map((f) => row(f, 'works', 'no reply')).join('')}
      </ul>
      <p style="margin:8px 0 0;">${fixed
        ? `<strong style="color:${OK};">0 of ${p.embeds.length} embeds blocked, 0 of ${p.flows.length} flows broken.</strong> The rest of the site keeps its popups, because it never sends these headers.`
        : `<strong style="color:${BAD};">${p.blocked} of ${p.embeds.length} embeds blocked, ${p.broken} of ${p.flows.length} popup flows broken.</strong> Each popup opens, finishes its work, and finds <code>window.opener</code> is <code>null</code>, so it can't tell the page.`}</p>
      <p style="margin:6px 0 0;color:var(--casebook-ink-muted);">For comparison, the page you are reading: <code>crossOriginIsolated</code> is ${String(Boolean(window.crossOriginIsolated))} and <code>SharedArrayBuffer</code> is ${typeof window.SharedArrayBuffer === 'undefined' ? 'missing' : 'available'}.</p>`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
