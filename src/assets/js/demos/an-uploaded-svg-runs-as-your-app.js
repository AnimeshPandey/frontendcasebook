import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const APP = 'https://app.example.com';
// type: the Content-Type the upload request carried. real: what the bytes are. via: a route that forgot the headers.
export const FILES = [
  { id: 'k3x9', name: 'invoice.svg', from: 'a guest', real: 'image/svg+xml', type: 'image/svg+xml', script: true, via: 'the old export link' },
  { id: 'p7w2', name: 'q3-report.html', from: 'a guest', real: 'text/html', type: 'text/html', script: true },
  { id: 'm4c8', name: 'logo.png', from: 'a guest', real: 'text/html', type: 'text/html', script: true },
  { id: 'a1r5', name: 'site-photo.jpg', from: 'Ilse', real: 'image/jpeg', type: 'image/jpeg' },
  { id: 'd6t3', name: 'floor-plan.svg', from: 'Ilse', real: 'image/svg+xml', type: 'image/svg+xml' },
  { id: 'h2n7', name: 'mockup.html', from: 'Kofi', real: 'text/html', type: 'text/html' },
  { id: 'z9q4', name: 'id-scan.jpg', from: 'Ilse', real: 'image/jpeg', type: 'image/jpeg', private: true },
];
export const EXT = { svg: 'image/svg+xml', html: 'text/html', png: 'image/png', jpg: 'image/jpeg' };
const PREVIEW = Object.values(EXT);
export const HOSTS = {
  perFile: { label: 'Per file: *.usercontent.example', origin: (f) => `https://${f.id}.usercontent.example`, inline: PREVIEW },
  shared: { label: 'Shared: usercontent.example', origin: () => 'https://usercontent.example', inline: PREVIEW },
  subdomain: { label: 'Subdomain: files.example.com', origin: () => 'https://files.example.com', inline: PREVIEW },
  // On the app's own origin, HTML has to be a download.
  app: { label: 'The app: app.example.com', origin: () => APP, inline: PREVIEW.filter((t) => t !== 'text/html') },
};

export function serve(f, host) {
  if (!host) return { origin: APP, headers: { 'Content-Type': f.type } };
  const origin = HOSTS[host].origin(f);
  if (f.via) return { origin, headers: { 'Content-Type': f.type } };
  const type = EXT[f.name.split('.').pop().toLowerCase()] || 'application/octet-stream';
  const how = HOSTS[host].inline.includes(type) ? 'inline' : 'attachment';
  return { origin, headers: { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': 'sandbox', 'Content-Disposition': `${how}; filename="${f.name}"` } };
}

export function open(f, res) {
  const h = res.headers;
  if ((h['Content-Disposition'] || '').startsWith('attachment')) return { shown: 'download', ran: false };
  const type = h['Content-Type'];
  if (type === 'text/html' || type === 'image/svg+xml') {
    const sandboxed = /\bsandbox\b/.test(h['Content-Security-Policy'] || '');
    return { shown: 'document', ran: Boolean(f.script) && !sandboxed, origin: sandboxed ? 'null' : res.origin };
  }
  if (type.startsWith('image/')) return { shown: type === f.real ? 'image' : 'broken image', ran: false };
  return { shown: 'download', ran: false };
}

// The last two labels are the site for these hosts; real code needs the Public Suffix List.
export const site = (origin) => new URL(origin).hostname.split('.').slice(-2).join('.');

export function reach(origin, served) {
  if (origin === APP) return { asApp: true, forged: false, read: [] };
  const read = served.filter((s) => s.file.private && s.res.origin === origin).map((s) => s.file.name);
  return { asApp: false, forged: site(origin) === site(APP), read };
}

export function run(host) {
  const served = FILES.map((file) => ({ file, res: serve(file, host) }));
  return served.map(({ file, res }) => {
    const o = open(file, res);
    return { file, res, ...o, ...(o.ran ? reach(o.origin, served) : { asApp: false, forged: false, read: [] }) };
  });
}

export function tally(rows) {
  const bad = rows.filter((r) => r.file.script);
  const good = rows.filter((r) => !r.file.script);
  const n = (f) => bad.filter(f).length;
  return { bad: bad.length, ran: n((r) => r.ran), asApp: n((r) => r.asApp), forged: n((r) => r.forged), read: n((r) => r.read.length > 0), files: good.length, previews: good.filter((r) => r.shown !== 'download').length };
}

const hostOf = (origin) => new URL(origin).host;
const sent = (h) => {
  const extra = [h['X-Content-Type-Options'], h['Content-Security-Policy'] && 'CSP sandbox', h['Content-Disposition']?.split(';')[0]].filter(Boolean);
  return `Content-Type: ${h['Content-Type']}, ${extra.length ? extra.join(', ') : 'nothing else'}`;
};

function outcome(r) {
  if (r.asApp) return status(`its script ran as ${hostOf(APP)}, signed in as Kofi`, 'bad');
  const harm = [r.forged && "sent POST /api/invite with Kofi's session cookie", ...r.read.map((name) => `read ${name}`)].filter(Boolean);
  if (harm.length) return status(`its script ${harm.join(' and ')}`, 'bad');
  if (r.ran) return status("its script ran in its own origin and reached nothing of the app's", 'warn');
  if (r.shown === 'download') return r.file.script ? status('downloaded, and nothing ran', 'ok') : status('downloaded, so there is no preview', 'warn');
  if (r.file.script) return status(r.shown === 'broken image' ? 'shown as a broken image, and the markup in it never ran' : 'shown, and its script never ran', 'ok');
  return status('shown', 'ok');
}

function summary(rows, fixed) {
  const t = tally(rows);
  const head = fixed
    ? `${t.asApp} of ${t.bad} files from the guest ran as the app, ${t.forged} forged a request and ${t.read} read another file.`
    : `${t.asApp} of ${t.bad} files from the guest ran as ${hostOf(APP)}, signed in as Kofi.`;
  const forger = rows.find((r) => r.forged);
  const why = fixed ? [
    t.asApp && "The old export link forgot the headers, and on the app's own origin that is enough.",
    forger && `${hostOf(forger.origin)} is the same site as ${hostOf(APP)}, so the SameSite=Lax session cookie went with the request.`,
    t.read && 'The script shared an origin with id-scan.jpg, so it could read it.',
    t.ran && !t.asApp && !t.forged && !t.read && 'The old export link forgot the headers, and the script it let run had an origin of its own.',
  ] : ['Each one was served from the app with the type its upload carried.'];
  return `${status(head, t.asApp + t.forged + t.read ? 'bad' : 'ok')} ${why.filter(Boolean).join(' ')} ${t.previews} of ${t.files} of the team's files showed a preview.`;
}

const SELECT = 'display:block;width:100%;max-width:100%;min-height:44px;margin-top:4px;font:inherit;padding:4px 8px;border:1px solid var(--casebook-border);border-radius:8px;background:var(--casebook-bg);color:var(--casebook-ink);';

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">Kofi is signed in to app.example.com and opens the seven files on one task. Three came from a guest. ${fixed
      ? "Each file is sent with a type from its extension, nosniff, CSP sandbox, and inline only if the tool previews that type. One old export route moved with the files and still sends invoice.svg with only its uploaded type. The app's session cookie is SameSite=Lax."
      : 'Every file is served from app.example.com/files/ with the Content-Type its upload carried.'}</p>
    ${fixed ? `<label style="display:block;margin-top:8px;font-size:13px;">Where files are served from<select data-host style="${SELECT}">${Object.entries(HOSTS).map(([k, h]) => `<option value="${k}">${h.label}</option>`).join('')}</select></label>` : ''}
    <div class="dk-mt-8">${btn('Open every attachment', 'data-run', true)}</div>
    <div data-out role="status" style="margin-top:8px;font-size:13px;line-height:1.5;overflow-wrap:anywhere;"></div>`;
  const select = vp.querySelector('[data-host]');
  const show = () => {
    const rows = run(fixed ? select.value : null);
    vp.querySelector('[data-out]').innerHTML = `
      <ul style="list-style:none;margin:0;padding:0;">${rows.map((r) => `<li style="padding:6px 0;border-top:1px solid var(--casebook-border);"><strong>${r.file.name}</strong>, from ${r.file.from}${r.file.via && fixed ? `, through ${r.file.via}` : ''}: ${outcome(r)}<br><span style="font-size:12px;color:var(--casebook-ink-muted);">${hostOf(r.res.origin)}, ${sent(r.res.headers)}</span></li>`).join('')}</ul>
      <p style="margin:8px 0 0;">${summary(rows, fixed)}</p>`;
  };
  vp.querySelector('[data-run]').addEventListener('click', show);
  if (select) select.addEventListener('change', show);
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
