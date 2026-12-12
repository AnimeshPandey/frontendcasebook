import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const EVENTS = ['Build started', 'Installing dependencies', 'Compiling 214 modules', 'Running unit tests', 'Tests passed (912)', 'Uploading assets', 'Warning: migration 0042 took 41 s and locked the orders table', 'Switching traffic: 10%', 'Switching traffic: 50%', 'Error rate normal', 'Switching traffic: 100%', 'Old version drained', 'Deploy finished'];
const EVERY = 500;
const RETRY = 1000;
const DROP_AT = 2700;
const DROP_FOR = 1600;

let teardown = null;

function setup(vp, mode) {
  teardown?.();
  const ac = new AbortController();
  const timers = new Set();
  teardown = () => { ac.abort(); timers.forEach(clearTimeout); };
  const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); };
  const sse = mode === 'fixed';
  let run = 0;

  vp.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:8px;">
      <button type="button" data-run style="${BTN}font-weight:600;">Stream a deploy with a network drop</button>
      <button type="button" data-drop style="${BTN}" disabled>Drop the connection now</button>
    </div>
    <p style="margin:8px 0 0;font-size:12px;color:var(--casebook-ink-muted);">${sse ? '<code>new EventSource("/deploys/381/events")</code>, server sends <code>id:</code> and <code>retry: 1000</code>' : '<code>new WebSocket("wss://…/deploys/381")</code> with a hand-written reconnect after 1 s'}</p>
    <p data-conn role="status" style="margin:8px 0 0;font-size:13px;font-weight:600;color:var(--casebook-ink);">Not connected</p>
    <ol data-log aria-label="Deploy log" style="margin:8px 0 0;padding:8px 10px 8px 34px;min-height:200px;border:1px solid var(--casebook-border);border-radius:8px;font-size:12.5px;line-height:1.45;color:var(--casebook-ink);"></ol>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:6px;margin-top:8px;font-size:12px;">
      <div style="padding:6px 8px;border:1px solid var(--casebook-border);border-radius:8px;"><div style="color:var(--casebook-ink-muted);">Log lines shown</div><div data-got style="font-size:18px;font-weight:700;">-</div></div>
      <div style="padding:6px 8px;border:1px solid var(--casebook-border);border-radius:8px;"><div style="color:var(--casebook-ink-muted);">Lost during the drop</div><div data-missed style="font-size:18px;font-weight:700;">-</div></div>
      <div style="padding:6px 8px;border:1px solid var(--casebook-border);border-radius:8px;"><div style="color:var(--casebook-ink-muted);">Reconnect logic you maintain</div><div style="font-size:14px;font-weight:700;color:${sse ? OK : BAD};">${sse ? 'Built in; server keeps a short buffer' : 'Retry loop, resume protocol'}</div></div>
    </div>`;

  const $ = (s) => vp.querySelector(s);
  const conn = $('[data-conn]');
  const logEl = $('[data-log]');
  const dropBtn = $('[data-drop]');

  const start = () => {
    const my = ++run;
    timers.forEach(clearTimeout);
    timers.clear();
    const live = () => my === run && !ac.signal.aborted;
    const buffer = [];
    const seen = new Set();
    let up = true;
    let open = false;
    let lastId = 0;
    logEl.innerHTML = '';
    $('[data-got]').textContent = '-';
    $('[data-missed]').textContent = '-';
    dropBtn.disabled = false;

    const show = (ev, replayed) => {
      if (seen.has(ev.id)) return;
      seen.add(ev.id);
      lastId = Math.max(lastId, ev.id);
      const warn = ev.text.startsWith('Warning');
      logEl.insertAdjacentHTML('beforeend', `<li value="${ev.id}" style="margin:1px 0;${warn ? 'font-weight:700;' : ''}">${ev.text}${replayed ? ` <span style="font-size:11px;color:${OK};">(replayed)</span>` : ''}</li>`);
    };
    const connect = () => {
      if (!live()) return;
      if (!up) {
        conn.textContent = `Reconnect failed, network still down. Retrying in ${RETRY / 1000} s…`;
        conn.style.color = BAD;
        later(connect, RETRY);
        return;
      }
      open = true;
      conn.style.color = OK;
      if (sse && lastId) {
        const missed = buffer.filter((e) => e.id > lastId);
        conn.textContent = `Reconnected. Sent Last-Event-ID: ${lastId}, server replayed ${missed.length} event${missed.length === 1 ? '' : 's'}.`;
        missed.forEach((e) => show(e, true));
      } else conn.textContent = lastId ? 'Reconnected. The server sends only new messages.' : 'Connected';
    };
    const drop = () => {
      if (!open || !live()) return;
      open = false;
      up = false;
      dropBtn.disabled = true;
      conn.textContent = `Connection lost. Retrying in ${RETRY / 1000} s…`;
      conn.style.color = BAD;
      later(() => { up = true; }, DROP_FOR);
      later(connect, RETRY);
    };
    dropBtn.onclick = drop;

    connect();
    EVENTS.forEach((text, i) => later(() => {
      if (!live()) return;
      const ev = { id: i + 1, text };
      buffer.push(ev);
      if (open) show(ev, false);
      if (i === EVENTS.length - 1) later(finish, 50);
    }, i * EVERY));
    later(drop, DROP_AT);

    function finish() {
      if (!live()) return;
      dropBtn.disabled = true;
      const lost = EVENTS.map((t, i) => ({ id: i + 1, text: t })).filter((e) => !seen.has(e.id));
      lost.forEach((e) => {
        const after = [...logEl.children].find((li) => Number(li.value) > e.id);
        const html = `<li value="${e.id}" style="margin:1px 0;color:${BAD};">Never arrived: ${e.text}</li>`;
        if (after) after.insertAdjacentHTML('beforebegin', html); else logEl.insertAdjacentHTML('beforeend', html);
      });
      $('[data-got]').textContent = `${seen.size} of ${EVENTS.length}`;
      $('[data-got]').style.color = seen.size === EVENTS.length ? OK : BAD;
      $('[data-missed]').textContent = lost.length ? `${lost.length}, including the warning` : '0';
      if (lost.length && !lost.some((e) => e.text.startsWith('Warning'))) $('[data-missed]').textContent = String(lost.length);
      $('[data-missed]').style.color = lost.length ? BAD : OK;
    }
  };

  $('[data-run]').addEventListener('click', start, { signal: ac.signal });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
