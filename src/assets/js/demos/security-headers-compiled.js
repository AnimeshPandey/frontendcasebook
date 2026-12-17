import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const DIRECTIVES = ['default-src', 'script-src', 'style-src', 'img-src', 'connect-src', 'font-src', 'object-src', 'base-uri', 'form-action', 'frame-ancestors', 'frame-src', 'worker-src', 'report-to'];

export const POLICY = {
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'Content-Security-Policy': { 'default-src': "'self'", 'object-src': "'none'", 'frame-ancestors': "'none'" },
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
};
const NAMES = Object.keys(POLICY);
const csp = (d) => Object.entries(d).map(([k, v]) => `${k} ${v}`).join('; ');
const text = (p) => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, typeof v === 'string' ? v : csp(v)]));

export const RESPONSES = [
  { name: 'Home page', from: 'nginx', status: 200 },
  { name: 'API', from: 'nginx', status: 200 },
  { name: 'Checkout page', from: 'nginx', status: 200, own: { 'Content-Security-Policy': csp({ ...POLICY['Content-Security-Policy'], 'frame-src': 'https://pay.example' }) } },
  { name: '404 page', from: 'nginx', status: 404 },
  { name: 'Uploaded picture', from: 'cdn', status: 200 },
  { name: 'Redirect from an old address', from: 'cdn', status: 301 },
];

/* nginx's add_header rules: success and redirect codes only unless "always", and a block with its own add_header inherits none. */
function nginx(r, rules, always) {
  if (r.status >= 400 && !always) return {};
  return r.own || rules;
}
export function byHand(r) {
  return r.from === 'cdn' ? { 'Strict-Transport-Security': POLICY['Strict-Transport-Security'] } : nginx(r, text(POLICY), false);
}
export function lint(policy) {
  for (const d of Object.keys(policy['Content-Security-Policy'])) {
    if (DIRECTIVES.includes(d)) continue;
    const near = DIRECTIVES.find((k) => k.startsWith(d) || d.startsWith(k));
    return `Unknown directive "${d}".${near ? ` Did you mean "${near}"?` : ''}`;
  }
  return '';
}
export function compiled(policy) {
  const rules = text(policy);
  return (r) => (r.from === 'cdn' ? rules : nginx({ ...r, own: r.own && { ...rules, ...r.own } }, rules, true));
}
export const missing = (headers) => NAMES.filter((n) => !headers[n]);

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">One site, six kinds of response, and four security headers that all of them should carry. ${fixed ? 'The headers are written once, in one file, and a build step turns that file into the nginx and CDN settings.' : 'Someone added the headers to nginx, someone else set one in the CDN, and the checkout page has a line of its own.'}</p>
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;">
      <button type="button" data-run style="${BTN}font-weight:600;">Check every response</button>
      ${fixed ? `<button type="button" data-typo style="${BTN}">Make a typo in the file</button>` : ''}
    </div>
    <div data-out role="status" style="margin-top:8px;font-size:13px;line-height:1.5;"></div>`;
  const out = vp.querySelector('[data-out]');
  vp.querySelector('[data-run]').addEventListener('click', () => {
    const serve = fixed ? compiled(POLICY) : byHand;
    const rows = RESPONSES.map((r) => ({ ...r, gaps: missing(serve(r)) }));
    const total = rows.length * NAMES.length;
    const gaps = rows.reduce((n, r) => n + r.gaps.length, 0);
    out.innerHTML = `
      <ul style="list-style:none;margin:0;padding:0;">${rows.map((r) => `<li style="padding:6px 0;border-top:1px solid var(--casebook-border);">${r.name} <span style="font-size:12px;color:var(--casebook-ink-muted);">(${r.status}, ${r.from === 'cdn' ? 'from the CDN' : 'from nginx'})</span><br><span style="color:${r.gaps.length ? BAD : OK};overflow-wrap:anywhere;">${r.gaps.length ? `Missing ${r.gaps.length === NAMES.length ? 'all four' : r.gaps.join(', ')}` : 'All four'}</span></li>`).join('')}</ul>
      <p style="margin:8px 0 0;">${gaps
        ? `<strong style="color:${BAD};">${gaps} of ${total} headers are missing.</strong> Every setting looks right where it is written. The checkout page's own line switched off the ones it should have inherited, and nginx leaves error pages out unless the line ends in <code>always</code>.`
        : `<strong style="color:${OK};">${total} of ${total} headers are there.</strong> The checkout page still has its own policy, added on top of the shared one.`}</p>`;
  });
  vp.querySelector('[data-typo]')?.addEventListener('click', () => {
    const { 'frame-ancestors': value, ...rest } = POLICY['Content-Security-Policy'];
    const problem = lint({ ...POLICY, 'Content-Security-Policy': { ...rest, 'frame-ancestor': value } });
    out.innerHTML = `<p style="margin:0;"><strong style="color:${OK};">The build stopped.</strong> ${problem}</p>
      <p style="margin:8px 0 0;">Nothing was deployed. A browser would have ignored the misspelled line, with a note in the console that nobody reads, and any site could have put yours in a frame.</p>`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
