import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const n = (x) => x.toLocaleString('en-GB');

// Sorted keys, so the same arguments always give the same text.
export function canonical(v) {
  if (Array.isArray(v)) return `[${v.map(canonical).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`).join(',')}}`;
  return JSON.stringify(v);
}

// FNV-1a keeps the demo synchronous; real code hashes with SHA-256.
export function argsHash(tool, args) {
  let h = 0x811c9dc5;
  for (const ch of canonical({ tool, args })) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0;
  return h.toString(16).padStart(8, '0');
}

const people = (k) => `${n(k)} ${k === 1 ? 'address' : 'people'}`;
export const TOOLS = {
  send_email: {
    label: 'Send an email',
    rows: (a) => [['To', `${a.audience}, ${people(a.recipients)}`, ['audience', 'recipients']], ['Subject', a.subject, ['subject']]],
    short: (a) => `email to ${people(a.recipients)}`,
  },
  refund: {
    label: 'Refund money',
    rows: (a) => [['Who', `${n(a.passengers)} passengers on the ${a.sailing}`, ['passengers', 'sailing']], ['Amount', `£${n(a.each)} each, £${n(a.passengers * a.each)} in all`, ['each', 'passengers']]],
    short: (a) => `refund of £${n(a.passengers * a.each)}`,
  },
  add_note: {
    label: 'Add a note to the sailing',
    rows: (a) => [['Sailing', a.sailing, ['sailing']], ['Note', a.text, ['text']]],
    short: (a) => `note "${a.text}"`,
  },
};

export const raise = (id, tool, args) => ({ id, tool, versions: [{ v: 1, args, by: 'the agent', at: null }] });
export const latest = (r) => r.versions[r.versions.length - 1];
export function edit(r, changes, by, at) {
  const prev = latest(r);
  return { ...r, versions: [...r.versions, { v: prev.v + 1, args: { ...prev.args, ...changes }, by, at }] };
}
export const changed = (a, b) => Object.keys({ ...a, ...b }).filter((k) => canonical(a[k]) !== canonical(b[k]));

// What the Approve click sends. Broken: the request id. Fixed: also the version on screen.
export const click = (r, seen, fixed) => (fixed ? { id: r.id, v: seen.v, hash: argsHash(r.tool, seen.args) } : { id: r.id });

export function serve(r, msg) {
  const now = latest(r);
  if (msg.hash && msg.hash !== argsHash(r.tool, now.args)) return { refused: true, now, fields: changed(r.versions[msg.v - 1].args, now.args) };
  return { refused: false, ran: now };
}

export const C1 = { audience: 'Booked on the 18:40', recipients: 214, subject: 'Your 18:40 sailing is cancelled' };
export const JULES_C1 = { audience: 'Booked today or tomorrow', recipients: 2140 };

// Made-up evening; times are when Ingrid opened and approved each request.
export const EVENING = [
  { id: 'c1', tool: 'send_email', args: C1, opened: '18:49', approved: '18:52', edits: [{ by: 'Jules', at: '18:51', changes: JULES_C1 }], second: 'decline' },
  { id: 'c2', tool: 'refund', args: { sailing: '18:40', passengers: 214, each: 58 }, opened: '18:53', approved: '18:54', edits: [] },
  { id: 'c3', tool: 'add_note', args: { sailing: '18:40', text: 'Cancelled, high wind' }, opened: '18:55', approved: '18:55', edits: [] },
  { id: 'c4', tool: 'refund', args: { sailing: '21:15', passengers: 38, each: 58 }, opened: '19:20', approved: '19:22', edits: [{ by: 'Jules', at: '19:21', changes: { each: 116 } }], second: 'approve' },
  { id: 'c5', tool: 'send_email', args: { audience: 'Booked on the 21:15', recipients: 38, subject: 'Your 21:15 sailing is cancelled' }, opened: '19:26', approved: '19:27', edits: [{ by: 'Jules', at: '19:24', changes: { subject: 'Your 21:15 sailing is cancelled, and your refund is on its way' } }] },
  { id: 'c6', tool: 'send_email', args: { audience: 'Harbour office', recipients: 1, subject: 'Two sailings cancelled tonight' }, opened: '19:30', approved: '19:31', edits: [] },
];

export function playEvening(fixed, script = EVENING) {
  return script.map((s) => {
    let r = raise(s.id, s.tool, s.args);
    for (const e of s.edits.filter((e) => e.at <= s.opened)) r = edit(r, e.changes, e.by, e.at);
    const seen = latest(r);
    for (const e of s.edits.filter((e) => e.at > s.opened && e.at <= s.approved)) r = edit(r, e.changes, e.by, e.at);
    const first = serve(r, click(r, seen, fixed));
    if (!first.refused) return { s, r, seen, ran: first.ran, read: seen, askedAgain: false };
    const again = latest(r);
    if (s.second !== 'approve') return { s, r, seen, ran: null, read: null, askedAgain: true, declined: true };
    return { s, r, seen, ran: serve(r, click(r, again, fixed)).ran, read: again, askedAgain: true };
  });
}

const reach = (tool, a) => (tool === 'send_email' ? a.recipients : 0);
const money = (tool, a) => (tool === 'refund' ? a.passengers * a.each : 0);
export function tally(rows) {
  const unseen = rows.filter((x) => x.ran && argsHash(x.s.tool, x.ran.args) !== argsHash(x.s.tool, x.read.args));
  const extra = (f) => unseen.reduce((t, x) => t + f(x.s.tool, x.ran.args) - f(x.s.tool, x.read.args), 0);
  return {
    approvals: rows.length,
    editedWhileReading: rows.filter((x) => latest(x.r).v !== x.seen.v).length,
    editedBefore: rows.filter((x) => x.seen.v > 1).length,
    unseen: unseen.length,
    extraPeople: extra(reach),
    extraMoney: extra(money),
    askedAgain: rows.filter((x) => x.askedAgain).length,
    declined: rows.filter((x) => x.declined).length,
  };
}

function card(r, shown, was) {
  const t = TOOLS[r.tool];
  const moved = was ? changed(was.args, shown.args) : [];
  const rows = t.rows(shown.args).map(([k, text, keys]) => {
    const hit = keys.some((key) => moved.includes(key));
    const old = hit ? t.rows(was.args).find((x) => x[0] === k)[1] : '';
    return `<p class="dk-m-t4 dk-break"><span class="dk-muted">${k}:</span> ${hit ? `${status(text, 'warn')} <span class="dk-fs-12 dk-muted">(was ${old}; ${shown.by}, ${shown.at})</span>` : text}</p>`;
  }).join('');
  return `<div class="dk-border dk-r-8 dk-p-10 dk-mt-8"${was ? ' tabindex="-1"' : ''} role="group" aria-label="Ingrid's screen: ${t.label}, ${t.short(shown.args)}">
    <p class="dk-m-0 dk-fs-12 dk-muted dk-break">Ingrid's screen${was ? ', asked again' : ', opened at 18:49'} · version ${shown.v} · hash <span class="dk-mono">${argsHash(r.tool, shown.args)}</span></p>
    <p class="dk-m-t6 dk-fw-700">${t.label}</p>${rows}</div>`;
}

function serverLine(r) {
  const now = latest(r);
  const who = now.at ? `saved by ${now.by} at ${now.at}` : `written by ${now.by}`;
  const [k, text] = TOOLS[r.tool].rows(now.args)[0];
  return `On the server now: version ${now.v}, ${who}. ${k}: ${text}.`;
}

function eveningRow(x, fixed) {
  const t = TOOLS[x.s.tool];
  const head = `<span class="dk-fw-600">${x.s.approved}</span> ${t.label}. Ingrid read version ${x.seen.v}, ${t.short(x.seen.args)}.`;
  const last = latest(x.r);
  if (!fixed && x.ran.v !== x.seen.v) return `${head} It ran version ${x.ran.v}, ${t.short(x.ran.args)}, ${last.by}'s edit at ${last.at}. ${status('Ran a version she never saw.', 'bad')}`;
  if (!x.askedAgain) return `${head} ${status('Ran what she read.', 'ok')}`;
  const end = x.declined ? 'She declined, and nothing ran.' : `She approved version ${x.ran.v}, ${t.short(x.ran.args)}.`;
  return `${head} Refused: ${last.by} saved version ${last.v} at ${last.at}, ${t.short(last.args)}. ${status('Asked again.', 'warn')} ${end}`;
}

function eveningSummary(t, fixed) {
  const lead = `${t.editedWhileReading} of ${t.approvals} requests were edited while Ingrid was reading them, and ${t.editedBefore} before she opened it.`;
  if (!fixed) return `${status(`${t.unseen} of ${t.approvals} approvals ran a version Ingrid never saw.`, 'bad')} ${lead} Those approvals sent ${n(t.extraPeople)} more emails and refunded £${n(t.extraMoney)} more than the versions she read.`;
  return `${status(`${t.unseen} of ${t.approvals} approvals ran a version Ingrid never saw.`, 'ok')} ${lead} ${t.askedAgain} approvals were refused and asked again: after seeing the change she declined ${t.declined} and approved ${t.askedAgain - t.declined}.`;
}

function setup(vp, fixed) {
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">The 18:40 ferry is cancelled, and the agent asks to email its passengers. Ingrid opened the request at 18:49. Jules can edit it from his own screen. ${fixed
      ? 'Approve sends the request id and the version on Ingrid\'s screen, and the server refuses a version that is no longer current.'
      : 'Approve sends the request id, and the server runs the request as it is when the click arrives.'}</p>
    <div data-card></div>
    <p class="dk-m-t8 dk-fs-12 dk-muted dk-break" data-server></p>
    <div class="dk-mt-8 dk-flex dk-wrap dk-gap-8" data-acts></div>
    <p class="dk-m-t10 dk-fs-13 dk-lh-15" data-out role="status"></p>
    <div class="dk-mt-12 dk-border-t dk-p-8-0">
      <p class="dk-m-0 dk-fs-13 dk-lh-15">The whole evening: six requests, all approved by Ingrid. Jules edits three of them.</p>
      <div class="dk-mt-8">${btn('Play the evening', 'data-run')}</div>
      <p class="dk-m-t8 dk-fs-13 dk-lh-15" data-evening role="status"></p>
      <ul class="dk-list-none dk-m-t8 dk-p-0 dk-fs-13 dk-lh-15" data-rows></ul>
    </div>`;
  const $ = (s) => vp.querySelector(s);
  let r, seen, was, done;
  const draw = () => {
    $('[data-card]').innerHTML = card(r, seen, was);
    $('[data-server]').textContent = serverLine(r);
    const k = seen.args.recipients;
    $('[data-acts]').innerHTML = done ? btn('Start again', 'data-reset')
      : `${latest(r).v === 1 ? btn("Jules saves his edit", 'data-edit') : ''}${btn(`Approve sending to ${people(k)}`, 'data-approve', true)}${was ? btn('Decline', 'data-decline') : ''}${btn('Start again', 'data-reset')}`;
  };
  const reset = () => {
    r = raise('c1', 'send_email', C1);
    seen = latest(r);
    was = null;
    done = false;
    $('[data-out]').textContent = '';
    draw();
  };
  $('[data-acts]').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const out = $('[data-out]');
    const kind = [...b.attributes].find((a) => a.name.startsWith('data-')).name;
    if (kind === 'data-reset') {
      reset();
    } else if (kind === 'data-edit') {
      r = edit(r, JULES_C1, 'Jules', '18:51');
      out.textContent = "Jules's edit saved at 18:51. Ingrid's screen still shows the version it loaded at 18:49.";
    } else if (kind === 'data-decline') {
      done = true;
      out.innerHTML = `${status('Declined. Nothing was sent.', 'ok')} Jules can finish his email and raise it as a new request.`;
    } else if (kind === 'data-approve') {
      const res = serve(r, click(r, seen, fixed));
      if (res.refused) {
        was = seen;
        seen = res.now;
        out.innerHTML = `${status('Refused. Nothing was sent.', 'warn')} Ingrid approved version ${was.v} (hash ${argsHash(r.tool, was.args)}), and the request is now version ${seen.v} (hash ${argsHash(r.tool, seen.args)}). Her card now shows what changed, and asks again.`;
      } else {
        done = true;
        const extra = res.ran.args.recipients - (was || seen).args.recipients;
        out.innerHTML = res.ran.v === seen.v
          ? `${status(`Sent to ${people(res.ran.args.recipients)}.`, 'ok')} Version ${res.ran.v}, the one on Ingrid's screen when she pressed Approve.${latest(r).v === 1 ? ' Nobody edited it in between, so nothing went wrong. Start again, and let Jules save his edit first.' : ''}`
          : `${status(`Sent to ${people(res.ran.args.recipients)}.`, 'bad')} Ingrid's screen showed version ${seen.v}, ${people(seen.args.recipients)}. Her click named only request ${r.id}, so the server ran version ${res.ran.v}, Jules's edit. ${n(extra)} people who were not on the 18:40 were told their 18:40 sailing is cancelled, and the log says Ingrid approved it.`;
      }
    }
    draw();
    // Redrawn buttons drop focus, so keep it in the controls.
    (was && !done ? $('[data-card] [role="group"]') : $(`[data-acts] [${kind}]`) || $('[data-acts] button')).focus();
  });
  $('[data-run]').addEventListener('click', () => {
    const rows = playEvening(fixed);
    $('[data-evening]').innerHTML = eveningSummary(tally(rows), fixed);
    $('[data-rows]').innerHTML = rows.map((x) => `<li class="dk-p-6-0 dk-border-t dk-break">${eveningRow(x, fixed)}</li>`).join('');
  });
  reset();
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, false),
    renderFixed: (vp) => setup(vp, true),
  });
}
