import { wireToggleDemo } from './_demo-utils.js';

const OK = 'var(--casebook-ok)';
const BAD = 'var(--casebook-critical)';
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
    <div class="dk-flex dk-wrap dk-gap-8">
      <button class="dk-btn" type="button" data-run>Stream a deploy with a network drop</button>
      <button class="dk-btn" type="button" data-drop disabled>Drop the connection now</button>
    </div>
    <p class="dk-m-t8 dk-fs-12 dk-muted">${sse ? '<code>new EventSource("/deploys/381/events")</code>, server sends <code>id:</code> and <code>retry: 1000</code>' : '<code>new WebSocket("wss://…/deploys/381")</code> with a hand-written reconnect after 1 s'}</p>
    <p class="dk-m-t8 dk-fs-13 dk-fw-600 dk-ink" data-conn role="status">Not connected</p>
    <ol class="dk-m-t8 dk-p-8-10-8-34 dk-min-h-200 dk-border dk-r-8 dk-fs-12-5 dk-lh-1-45 dk-ink" data-log aria-label="Deploy log"></ol>
    <div class="dk-grid dk-cols-140 dk-gap-6 dk-mt-8 dk-fs-12">
      <div class="dk-p-6-8 dk-border dk-r-8"><div class="dk-muted">Log lines shown</div><div class="dk-fs-18 dk-fw-700" data-got>-</div></div>
      <div class="dk-p-6-8 dk-border dk-r-8"><div class="dk-muted">Lost during the drop</div><div class="dk-fs-18 dk-fw-700" data-missed>-</div></div>
      <div class="dk-p-6-8 dk-border dk-r-8"><div class="dk-muted">Reconnect logic you maintain</div><div class="dk-fs-14 dk-fw-700 ${sse ? 'dk-ok' : 'dk-bad'}">${sse ? 'Built in; server keeps a short buffer' : 'Retry loop, resume protocol'}</div></div>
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
      logEl.insertAdjacentHTML('beforeend', `<li class="dk-m-1-0" value="${ev.id}" style="${warn ? 'font-weight:700;' : ''};">${ev.text}${replayed ? ` <span class="dk-fs-11 dk-ok">(replayed)</span>` : ''}</li>`);
    };
    const connect = () => {
      if (!live()) return;
      if (!up) {
        conn.textContent = `Reconnect failed, network still down. Retrying in ${RETRY / 1000} s…`;
        conn.style.color = BAD; conn.dataset.mark = 'bad';
        later(connect, RETRY);
        return;
      }
      open = true;
      conn.style.color = OK; conn.dataset.mark = 'ok';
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
      conn.style.color = BAD; conn.dataset.mark = 'bad';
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
        const html = `<li class="dk-m-1-0 dk-bad" value="${e.id}">Never arrived: ${e.text}</li>`;
        if (after) after.insertAdjacentHTML('beforebegin', html); else logEl.insertAdjacentHTML('beforeend', html);
      });
      $('[data-got]').textContent = `${seen.size} of ${EVENTS.length}`;
      $('[data-got]').style.color = seen.size === EVENTS.length ? OK : BAD; $('[data-got]').dataset.mark = seen.size === EVENTS.length ? 'ok' : 'bad';
      $('[data-missed]').textContent = lost.length ? `${lost.length}, including the warning` : '0';
      if (lost.length && !lost.some((e) => e.text.startsWith('Warning'))) $('[data-missed]').textContent = String(lost.length);
      $('[data-missed]').style.color = lost.length ? BAD : OK; $('[data-missed]').dataset.mark = lost.length ? 'bad' : 'ok';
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
