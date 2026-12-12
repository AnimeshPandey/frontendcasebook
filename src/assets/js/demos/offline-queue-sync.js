import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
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
    <div role="radiogroup" aria-label="Network" style="display:flex;flex-wrap:wrap;gap:10px;font-size:13px;color:var(--casebook-ink);">
      ${[['online', 'Online'], ['offline', 'Basement (offline)'], ['flaky', 'Flaky reconnect']].map(([v, l], i) => `<label style="display:flex;gap:6px;align-items:center;min-height:40px;"><input type="radio" name="oqs-net" value="${v}" ${i ? '' : 'checked'} style="width:18px;height:18px;"> ${l}</label>`).join('')}
    </div>
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:6px;">
      <button type="button" data-save style="${BTN}font-weight:600;">Save a note</button>
      <button type="button" data-reopen style="${BTN}">Close and reopen the tab</button>
    </div>
    <p data-queue style="margin:8px 0 0;font-size:12.5px;color:var(--casebook-ink-muted);"></p>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px;margin-top:6px;font-size:12.5px;color:var(--casebook-ink);">
      <div style="padding:8px 10px;border:1px solid var(--casebook-border);border-radius:8px;"><strong>Server has</strong><ol data-server style="margin:4px 0 0;padding-left:18px;line-height:1.6;"></ol></div>
      <div style="padding:8px 10px;border:1px solid var(--casebook-border);border-radius:8px;"><strong>Log</strong><ol data-log style="margin:4px 0 0;padding-left:18px;line-height:1.6;"></ol></div>
    </div>
    <p data-out role="status" style="margin:8px 0 0;font-size:13px;color:var(--casebook-ink);"></p>`;

  const $ = (s) => vp.querySelector(s);
  const queue = () => (fixed ? disk.queue : tab.queue);
  const log = (t, bad) => $('[data-log]').insertAdjacentHTML('beforeend', `<li style="color:${bad ? BAD : 'inherit'};">${t}</li>`);

  const paint = () => {
    const q = queue();
    $('[data-queue]').textContent = q.length ? `${q.length} note${q.length === 1 ? '' : 's'} waiting to send${fixed ? ' (saved on the device)' : ' (in memory)'}.` : 'Nothing waiting to send.';
    const counts = {};
    server.notes.forEach((n) => { counts[n] = (counts[n] || 0) + 1; });
    $('[data-server]').innerHTML = server.notes.map((n) => `<li style="color:${counts[n] > 1 ? BAD : 'inherit'};">${n}${counts[n] > 1 ? ' (duplicate)' : ''}</li>`).join('') || '<li style="list-style:none;margin-left:-18px;color:var(--casebook-ink-muted);">No notes yet</li>';
    const arrived = new Set(server.notes).size;
    const lost = written - arrived - new Set(q.map((x) => x.text)).size;
    const dupes = server.notes.length - arrived;
    $('[data-out]').innerHTML = `Written: ${written} · arrived: ${arrived} · <span style="color:${lost ? BAD : OK};">lost: ${lost}</span> · <span style="color:${dupes ? BAD : OK};">duplicates: ${dupes}</span>`;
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
