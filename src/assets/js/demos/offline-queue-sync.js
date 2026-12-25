import { wireToggleDemo } from './_demo-utils.js';
const NOTES = ['Boiler room: valve leaking', 'Stairwell B: handrail loose', 'Car park: exit sign out', 'Plant room: filter overdue', 'Basement: damp on north wall'];

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  const server = { notes: [], keys: new Set() };
  const disk = { queue: [] };
  let tab = { queue: [] };
  let net = 'online';
  let written = 0;
  let flakyLost = new Set();

  vp.innerHTML = `
    <div class="dk-flex dk-wrap dk-gap-10 dk-fs-13 dk-ink" role="radiogroup" aria-label="Network">
      ${[['online', 'Online'], ['offline', 'Basement (offline)'], ['flaky', 'Flaky reconnect']].map(([v, l], i) => `<label class="dk-flex dk-gap-6 dk-items-center" style="min-height:40px;"><input class="dk-w-18 dk-h-18" type="radio" name="oqs-net" value="${v}" ${i ? '' : 'checked'}> ${l}</label>`).join('')}
    </div>
    <div class="dk-flex dk-wrap dk-gap-8 dk-mt-6">
      <button class="dk-btn" type="button" data-save>Save a note</button>
      <button class="dk-btn" type="button" data-reopen>Close and reopen the tab</button>
    </div>
    <p class="dk-m-t8 dk-fs-12-5 dk-muted" data-queue></p>
    <div class="dk-grid dk-cols-200 dk-gap-8 dk-mt-6 dk-fs-12-5 dk-ink">
      <div class="dk-p-8-10 dk-border dk-r-8"><strong>Server has</strong><ol class="dk-m-t4 dk-pl-18 dk-lh-16" data-server></ol></div>
      <div class="dk-p-8-10 dk-border dk-r-8"><strong>Log</strong><ol class="dk-m-t4 dk-pl-18 dk-lh-16" data-log></ol></div>
    </div>
    <p class="dk-m-t8 dk-fs-13 dk-ink" data-out role="status"></p>`;

  const $ = (s) => vp.querySelector(s);
  const queue = () => (fixed ? disk.queue : tab.queue);
  const log = (t, bad) => $('[data-log]').insertAdjacentHTML('beforeend', `<li class="${bad ? 'dk-bad' : 'dk-c-inherit'}">${t}</li>`);

  const paint = () => {
    const q = queue();
    $('[data-queue]').textContent = q.length ? `${q.length} note${q.length === 1 ? '' : 's'} waiting to send${fixed ? ' (saved on the device)' : ' (in memory)'}.` : 'Nothing waiting to send.';
    const counts = {};
    server.notes.forEach((n) => { counts[n] = (counts[n] || 0) + 1; });
    $('[data-server]').innerHTML = server.notes.map((n) => `<li class="${counts[n] > 1 ? 'dk-bad' : 'dk-c-inherit'}">${n}${counts[n] > 1 ? ' (duplicate)' : ''}</li>`).join('') || '<li class="dk-list-none dk-ml-18 dk-muted">No notes yet</li>';
    const arrived = new Set(server.notes).size;
    const lost = written - arrived - new Set(q.map((x) => x.text)).size;
    const dupes = server.notes.length - arrived;
    $('[data-out]').innerHTML = `Written: ${written} · arrived: ${arrived} · <span class="${lost ? 'dk-bad' : 'dk-ok'}">lost: ${lost}</span> · <span class="${dupes ? 'dk-bad' : 'dk-ok'}">duplicates: ${dupes}</span>`;
  };

  const send = (item) => {
    if (net === 'offline') return 'offline';
    if (fixed && server.keys.has(item.key)) { log(`"${item.text}": key seen before, server returned the existing note`); return 'ok'; }
    server.notes.push(item.text);
    if (fixed) server.keys.add(item.key);
    if (net === 'flaky' && !flakyLost.has(item.text)) {
      flakyLost.add(item.text);
      log(`"${item.text}": saved on the server, but the response was lost`, true);
      return 'lost';
    }
    log(`"${item.text}": saved`);
    return 'ok';
  };

  const replay = (why) => {
    const q = queue();
    if (!q.length) return;
    log(`Replay (${why})`);
    while (q.length) {
      const r = send(q[0]);
      if (r !== 'ok') break;
      q.shift();
    }
    paint();
  };

  vp.querySelectorAll('input[name="oqs-net"]').forEach((r) => r.addEventListener('change', () => {
    net = r.value;
    if (net === 'offline') return;
    replay('online event');
    if (net === 'flaky' && queue().length) setTimeout(() => replay('retry'), 600);
  }));

  $('[data-save]').addEventListener('click', () => {
    const text = NOTES[written % NOTES.length] + (written >= NOTES.length ? ` (${Math.floor(written / NOTES.length) + 1})` : '');
    written++;
    queue().push({ text, key: crypto.randomUUID() });
    if (net !== 'offline') replay('save');
    if (net === 'flaky' && queue().length) setTimeout(() => replay('retry'), 600);
    paint();
  });

  $('[data-reopen]').addEventListener('click', () => {
    tab = { queue: [] };
    log(fixed ? 'Tab reopened. The queue was read back from the device.' : 'Tab reopened. The in-memory queue is gone.', !fixed);
    if (fixed && net !== 'offline') replay('page load');
    paint();
  });
  paint();
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
