import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

// The book's widget types: since is the release that shipped it, fallback a type it can be shown as.
export const WIDGETS = [
  { type: 'text', since: 0, fallback: '' },
  { type: 'number', since: 0, fallback: '' },
  { type: 'date', since: 0, fallback: '' },
  { type: 'picklist', since: 0, fallback: '' },
  { type: 'lookup', since: 0, fallback: '' },
  { type: 'currency', since: 0, fallback: '' },
  { type: 'rich-text', since: 1, fallback: 'text' },
  { type: 'rating', since: 3, fallback: 'number' },
  { type: 'geo', since: 5, fallback: 'text' },
  { type: 'signature', since: 7, fallback: 'text' },
  { type: 'formula', since: 9, fallback: 'text' },
  { type: 'multi-currency', since: 11, fallback: 'currency' },
];
const BY_TYPE = Object.fromEntries(WIDGETS.map((w) => [w.type, w]));
export const release = (day) => Math.max(0, Math.floor(day / 14));
export const knownAt = (r) => WIDGETS.filter((w) => w.since <= r).map((w) => w.type);

export function rng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { next, int: (min, max) => min + Math.floor(next() * (max - min + 1)) };
}

// Same draws, in the same order, as the book's fields() and clients(), so the totals match.
export function customFields(rand, n = 120, days = 180) {
  return Array.from({ length: n }, (_, i) => {
    const day = rand.int(0, days - 1);
    const shipped = WIDGETS.filter((w) => w.since <= release(day));
    const w = rand.next() < 0.3 ? shipped.at(-1) : shipped[rand.int(0, shipped.length - 1)];
    return { id: `f${i}`, day, type: w.type, value: rand.next() < 0.6 ? 'set' : '' };
  }).sort((a, b) => a.day - b.day);
}

export function sessions(rand, n = 2000, days = 180) {
  return Array.from({ length: n }, () => {
    const day = rand.int(0, days - 1);
    const mobile = rand.next() < 0.3;
    const lag = mobile ? rand.int(0, 60) : rand.next() < 0.8 ? 0 : rand.int(1, 10);
    return { day, release: release(day - lag), mobile };
  });
}

export function resolve(type, known) {
  if (known.includes(type)) return { widget: type, readOnly: false };
  const fb = BY_TYPE[type]?.fallback;
  return fb && known.includes(fb) ? { widget: fb, readOnly: true } : null;
}

export function layout(fields, known, mode) {
  const shown = [];
  const hidden = [];
  for (const f of fields) {
    const r = mode === 'fixed' ? resolve(f.type, known) : known.includes(f.type) ? { widget: f.type, readOnly: false } : null;
    if (r) shown.push({ ...f, ...r });
    else hidden.push(f);
  }
  return { shown, hidden };
}

export function buildSave({ shown }, edits, mode) {
  if (mode === 'broken') return { method: 'PUT', body: Object.fromEntries(shown.map((f) => [f.id, f.id in edits ? edits[f.id] : f.value])) };
  // A fallback is lossy: writing a signature back as text would replace the signature.
  const changed = shown.filter((f) => !f.readOnly && f.id in edits && edits[f.id] !== f.value);
  return { method: 'PATCH', body: Object.fromEntries(changed.map((f) => [f.id, edits[f.id]])) };
}

export function applySave(record, { method, body }) {
  if (method === 'PUT') return Object.fromEntries(Object.keys(record).map((k) => [k, k in body ? body[k] : '']));
  return { ...record, ...body };
}

export const wipedFields = (before, after, edits) => Object.keys(before).filter((k) => before[k] !== '' && after[k] === '' && !(k in edits));

export const PHONE_RELEASE = 4;
export const DEAL = [
  { id: 'name', label: 'Deal name', type: 'text', value: 'Warehouse lighting renewal' },
  { id: 'amount', label: 'Amount', type: 'currency', value: '48,000' },
  { id: 'stage', label: 'Stage', type: 'picklist', value: 'Proposal' },
  { id: 'rating', label: 'Customer rating', type: 'rating', value: '4' },
  { id: 'site', label: 'Site', type: 'geo', value: '53.4808, -2.2426' },
  { id: 'dock', label: 'Delivery point', type: 'geo', value: '53.4631, -2.2913' },
  { id: 'signature', label: 'Customer signature', type: 'signature', value: 'signed on 2 March' },
  { id: 'next', label: 'Next step', type: 'text', value: 'Send the contract' },
];

function screen(fields, known, mode) {
  const lay = layout(fields, known, mode);
  const record = Object.fromEntries(fields.map((f) => [f.id, f.value]));
  const edits = { next: 'edited' };
  const after = applySave(record, buildSave(lay, edits, mode));
  return {
    withUnknown: fields.some((f) => !known.includes(f.type)) ? 1 : 0,
    hidden: lay.hidden.length,
    fallback: lay.shown.filter((f) => f.readOnly).length,
    wiped: wipedFields(record, after, edits).length,
  };
}

export function replay(mode) {
  const custom = customFields(rng(98));
  const t = { screens: 0, mobile: 0, withUnknown: 0, hidden: 0, fallback: 0, wiped: 0 };
  // Screens with the same fields and release save alike, so each pair is worked out once.
  const seen = new Map();
  for (const s of sessions(rng(980))) {
    const n = custom.filter((f) => f.day <= s.day).length;
    const key = `${n}|${s.release}`;
    if (!seen.has(key)) seen.set(key, screen([{ id: 'next', type: 'text', value: 'set' }, ...custom.slice(0, n)], knownAt(s.release), mode));
    const r = seen.get(key);
    t.screens += 1;
    t.mobile += s.mobile ? 1 : 0;
    for (const k of ['withUnknown', 'hidden', 'fallback', 'wiped']) t[k] += r[k];
  }
  return t;
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const num = (x) => x.toLocaleString('en-US');
const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);
const REPLAYS = {};
const LABEL = Object.fromEntries(DEAL.map((f) => [f.id, f.label]));

const phoneRow = (f, i) => `<li class="dk-p-4-0${i ? ' dk-border-t' : ''} dk-break"><span class="dk-fw-600">${f.label}</span>: ${esc(f.value)}${f.readOnly
  ? `<br><span class="dk-fs-12 dk-muted">Read-only, shown as ${f.widget}. Update the app to edit it.</span>` : ''}</li>`;

function serverRow(f, original, now, edits) {
  const v = now[f.id];
  const mark = wipedFields(original, now, edits).includes(f.id) ? ` ${status('wiped', 'bad')}` : v !== original[f.id] ? ` ${status('changed', 'ok')}` : '';
  return `<li class="dk-p-4-0 dk-border-t dk-break"><span class="dk-fw-600">${f.label}</span> <span class="dk-fs-12 dk-muted">(${f.type})</span>: ${v === '' ? '<span class="dk-muted">empty</span>' : esc(v)}${mark}</li>`;
}

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  const known = knownAt(PHONE_RELEASE);
  const original = Object.fromEntries(DEAL.map((f) => [f.id, f.value]));
  let record = original;
  let lay = layout(DEAL, known, mode);
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">Since this phone's app (release 4) was built, an admin added three fields to Deal: Site and Delivery point use the geo widget type from release 5, and Customer signature the signature type from release 7. ${fixed
      ? 'The app asks for the layout with the widget types it can draw, and each new type names a fallback, so the three fields arrive as read-only text. Save sends only the fields that changed, with PATCH.'
      : 'The app leaves out any field whose widget type it does not know. Save sends every field on the screen back, with PUT.'}</p>
    <p class="dk-m-t10 dk-fs-12 dk-fw-700">What the phone shows</p>
    <div class="dk-mt-4"><div class="dk-p-10-12 dk-border dk-r-8">
      <ul class="dk-m-0 dk-p-0 dk-list-none dk-fs-13 dk-lh-15" data-phone></ul>
      <label class="dk-block dk-mt-8 dk-fs-13 dk-fw-600" for="hop-next">Next step</label>
      <input id="hop-next" type="text" data-next class="dk-block dk-w-full dk-border-box dk-mt-4 dk-p-6-8 dk-r-6 dk-border dk-bg dk-ink dk-font-inherit" value="${esc(original.next)}">
      <div class="dk-mt-8">${btn('Save the deal', 'data-save', true)}</div>
    </div></div>
    <p class="dk-m-t10 dk-fs-12 dk-fw-700">The request the phone sends</p>
    <div class="dk-mt-4"><pre class="dk-m-0 dk-p-8-10 dk-r-6 dk-bg-surface-2 dk-mono dk-fs-12 dk-pre-wrap dk-break" data-req>Nothing sent yet.</pre></div>
    <p class="dk-m-t10 dk-fs-12 dk-fw-700">The deal on the server</p>
    <ul class="dk-m-t4 dk-p-0 dk-list-none dk-fs-13 dk-lh-15" data-record></ul>
    <div class="dk-mt-8 dk-fs-13 dk-lh-15" data-out role="status">Change Next step if you like, then press "Save the deal".</div>
    <p class="dk-m-t12 dk-fs-13 dk-lh-15">The replay runs the book's model with this version's rules: 120 custom fields added over 180 days, an app release every 14 days, and 2,000 deal screens each opened and saved once, from web tabs and from phones up to 60 days behind.</p>
    <div class="dk-mt-8">${btn('Replay 180 days', 'data-replay')}</div>
    <div class="dk-mt-8 dk-fs-13 dk-lh-15" data-replay-out role="status"></div>`;
  const $ = (s) => vp.querySelector(s);
  const draw = (edits) => {
    $('[data-phone]').innerHTML = lay.shown.filter((f) => f.id !== 'next').map(phoneRow).join('');
    $('[data-record]').innerHTML = DEAL.map((f) => serverRow(f, original, record, edits)).join('');
  };
  draw({});
  $('[data-save]').addEventListener('click', () => {
    const edits = { next: $('[data-next]').value };
    const req = buildSave(lay, edits, mode);
    const sent = Object.keys(req.body).length;
    if (req.method === 'PUT' || sent) record = applySave(record, req);
    $('[data-req]').textContent = req.method === 'PUT' || sent ? `${req.method} /deals/1042\n${JSON.stringify(req.body, null, 2)}` : 'Nothing changed, so nothing was sent.';
    lay = layout(DEAL.map((f) => ({ ...f, value: record[f.id] })), known, mode);
    draw(edits);
    const wiped = wipedFields(original, record, edits);
    const head = `${wiped.length} of ${DEAL.length} values wiped.`;
    const readOnly = lay.shown.filter((f) => f.readOnly).length;
    $('[data-out]').innerHTML = fixed
      ? `${status(head, 'ok')} The phone sent ${sent} field${sent === 1 ? '' : 's'}. The ${readOnly} read-only fields were on screen, and a read-only field is never sent, so the server kept them.`
      : `${status(head, 'bad')} The server accepted the save. The phone sent ${sent} fields, and ${list(wiped.map((k) => LABEL[k]))} were not among them, so the PUT left them empty. Nothing on the phone said so.`;
  });
  $('[data-replay]').addEventListener('click', () => {
    const t = (REPLAYS[mode] ??= replay(mode));
    $('[data-replay-out]').innerHTML = fixed
      ? `${status(`${num(t.wiped)} values wiped, ${num(t.hidden)} fields hidden.`, 'ok')} Of ${num(t.screens)} screens, ${num(t.withUnknown)} had a field whose widget type was newer than the app. They showed ${num(t.fallback)} fields read-only in a fallback, each with a hint to update, and no screen failed.`
      : `${status(`${num(t.wiped)} values wiped on save.`, 'bad')} Of ${num(t.screens)} screens (${num(t.mobile)} on phones), ${num(t.withUnknown)} had a field whose widget type was newer than the app. The app hid ${num(t.hidden)} fields, and each whole-record save emptied the hidden ones that held a value. Failing those ${num(t.withUnknown)} screens instead would keep the values and block the people on them.`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
