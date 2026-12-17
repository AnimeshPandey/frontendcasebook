import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
// sent: the audit request as it left the browser, or null if it never did.
export const ACTIONS = [
  { did: 'Sam opened the customer list', how: 'nothing unusual', sent: 'Sam opened the customer list' },
  { did: 'Sam exported 5,000 customers', how: 'an ad blocker stopped the audit request', sent: null },
  { did: 'Sam deleted a customer', how: 'the request was edited in DevTools', sent: 'Ana deleted a customer' },
  { did: 'Sam changed the payout account', how: 'the tab closed before the request left', sent: null },
];

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const sha = async (s) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));

export async function chain(lines) {
  const log = [];
  for (const line of lines) log.push({ line, hash: await sha((log.length ? log[log.length - 1].hash : '') + line) });
  return log;
}

export async function firstBroken(log) {
  let prev = '';
  for (let i = 0; i < log.length; i++) {
    const h = await sha(prev + log[i].line);
    if (h !== log[i].hash) return i;
    prev = h;
  }
  return -1;
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  const canHash = Boolean(window.crypto && crypto.subtle);
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">Sam does four things in a customer database. ${fixed ? 'The server writes a log entry as it handles each API call, and it builds the export file itself, so the browser has nothing to report.' : 'After each one, the app in the browser sends an audit event, the way it sends analytics.'}</p>
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;">
      <button type="button" data-run style="${BTN}font-weight:600;">Do four things</button>
      ${fixed && canHash ? `<button type="button" data-tamper style="${BTN}" hidden>Edit the log as a database admin</button>` : ''}
    </div>
    <div data-out role="status" style="margin-top:8px;font-size:13px;line-height:1.6;"></div>`;
  const out = vp.querySelector('[data-out]');
  const tamper = vp.querySelector('[data-tamper]');
  let log = [];
  const draw = (tail) => {
    const right = ACTIONS.filter((a, i) => (log[i] ? log[i].line : null) === a.did).length;
    out.innerHTML = `<ol style="margin:0;padding-left:1.4rem;display:grid;gap:8px;">${ACTIONS.map((a, i) => {
      const line = log[i] ? log[i].line : null;
      const good = line === a.did;
      return `<li><strong>${a.did}</strong>${fixed ? '' : `<br><span style="font-size:12px;color:var(--casebook-ink-muted);">${a.how}</span>`}<br><span style="color:${good ? OK : BAD};">Log: ${line ? esc(line) : 'no entry'}</span>${log[i] && log[i].hash ? `<br><code style="font-size:12px;">${log[i].hash.slice(0, 12)}</code>` : ''}</li>`;
    }).join('')}</ol><p style="margin:8px 0 0;">${tail || `<strong style="color:${right === ACTIONS.length ? OK : BAD};">${right} of ${ACTIONS.length} actions are in the log as they happened.</strong> ${fixed ? 'An action that reached the server is an action that was logged.' : 'One entry blames Ana, and the server has no way to tell.'}${fixed && canHash ? ' Each entry also carries a hash of itself and the entry before it.' : ''}`}</p>`;
  };
  vp.querySelector('[data-run]').addEventListener('click', async () => {
    if (!fixed) log = ACTIONS.map((a) => (a.sent ? { line: a.sent } : null));
    else log = canHash ? await chain(ACTIONS.map((a) => a.did)) : ACTIONS.map((a) => ({ line: a.did }));
    if (tamper) tamper.hidden = false;
    draw();
  });
  if (tamper) tamper.addEventListener('click', async () => {
    log[1] = { ...log[1], line: 'Sam opened the help page' };
    const at = await firstBroken(log);
    draw(`<strong>The check failed at entry ${at + 1}.</strong> Its text no longer matches its hash, and nothing after it can be trusted until someone compares it with the copy kept elsewhere.`);
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
