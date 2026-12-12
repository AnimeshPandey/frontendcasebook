import { wireToggleDemo } from './_demo-utils.js';

const MESSAGES = ['Deploy notes for Friday', 'Design review moved to 3pm', 'New laptop request form'];
const LATENCIES = [300, 900, 2000];
const BTN = 'display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:8px;font-size:18px;cursor:pointer;background:var(--casebook-bg);border:1px solid var(--casebook-border);';
const MONO = 'font-family:var(--casebook-mono,monospace);font-size:12px;';

let teardown = null;

function setup(vp, mode) {
  teardown?.();
  const ac = new AbortController();
  const timers = new Set();
  teardown = () => { ac.abort(); timers.forEach(clearTimeout); };
  const on = (el, type, fn) => el.addEventListener(type, fn, { signal: ac.signal });

  const server = MESSAGES.map(() => false);
  const confirmed = MESSAGES.map(() => false);
  const shown = MESSAGES.map(() => false);
  const pending = MESSAGES.map(() => 0);
  const timings = [];
  let failNext = false;

  vp.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center;margin-bottom:10px;font-size:13px;color:var(--casebook-ink);">
      <label style="display:flex;gap:6px;align-items:center;">Server latency
        <select data-latency style="font:inherit;padding:4px 6px;border-radius:6px;border:1px solid var(--casebook-border);background:var(--casebook-bg);color:var(--casebook-ink);">
          ${LATENCIES.map((ms) => `<option value="${ms}" ${ms === 900 ? 'selected' : ''}>${ms} ms</option>`).join('')}
        </select>
      </label>
      <label style="display:flex;gap:6px;align-items:center;cursor:pointer;"><input type="checkbox" data-fail> Fail the next request</label>
    </div>
    <table style="width:100%;border-collapse:collapse;font-size:13.5px;color:var(--casebook-ink);">
      <thead><tr style="font-size:12px;color:var(--casebook-ink-muted);text-align:left;">
        <th scope="col" style="padding:4px 6px;font-weight:500;">Message</th>
        <th scope="col" style="padding:4px 6px;font-weight:500;">Star</th>
        <th scope="col" style="padding:4px 6px;font-weight:500;">Server</th>
      </tr></thead>
      <tbody>${MESSAGES.map((m, i) => `
        <tr style="border-top:1px solid var(--casebook-border);">
          <td style="padding:6px;">${m}</td>
          <td style="padding:6px;"><button type="button" data-star="${i}" aria-pressed="false" aria-label="Star: ${m}" style="${BTN}"></button></td>
          <td data-server="${i}" style="padding:6px;${MONO}color:var(--casebook-ink-muted);"></td>
        </tr>`).join('')}
      </tbody>
    </table>
    <div data-status role="status" style="min-height:40px;margin-top:10px;font-size:13px;"></div>
    <p data-timing style="margin:4px 0 0;${MONO}color:var(--casebook-ink-muted);"></p>`;

  const latencySel = vp.querySelector('[data-latency]');
  const failBox = vp.querySelector('[data-fail]');
  const stars = [...vp.querySelectorAll('[data-star]')];
  const serverCells = [...vp.querySelectorAll('[data-server]')];
  const status = vp.querySelector('[data-status]');
  const timing = vp.querySelector('[data-timing]');

  on(failBox, 'change', () => { failNext = failBox.checked; });

  const request = (i, starred) => new Promise((resolve, reject) => {
    const base = Number(latencySel.value);
    const ms = Math.round(base * (0.6 + Math.random() * 0.8));
    const fail = failNext;
    failNext = false;
    failBox.checked = false;
    const t = setTimeout(() => {
      timers.delete(t);
      if (fail) return reject(new Error('503'));
      server[i] = starred;
      paint();
      resolve(starred);
    }, ms);
    timers.add(t);
  });

  const paint = () => stars.forEach((b, i) => {
    const waiting = mode === 'broken' && pending[i] > 0;
    b.textContent = waiting ? '…' : shown[i] ? '★' : '☆';
    b.style.color = shown[i] ? '#B7791F' : 'var(--casebook-ink-muted)';
    b.style.opacity = mode === 'fixed' && pending[i] > 0 ? '0.75' : '1';
    b.setAttribute('aria-pressed', String(shown[i]));
    b.setAttribute('aria-busy', String(waiting));
    serverCells[i].textContent = server[i] ? 'starred' : 'not starred';
  });

  const recordTiming = (t0) => requestAnimationFrame(() => {
    timings.unshift(Math.round(performance.now() - t0));
    timings.length = Math.min(timings.length, 4);
    timing.textContent = `time from tap to the star changing: ${timings.map((t) => `${t} ms`).join(', ')}`;
  });

  const fail = (i, retry) => {
    status.innerHTML = `<span style="color:color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink));">Couldn't ${retry ? 'star' : 'unstar'} "${MESSAGES[i]}". The server refused.</span> <button type="button" data-retry="${i}" style="margin-left:6px;padding:3px 10px;border-radius:6px;font:inherit;font-size:12.5px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);">Try again</button>`;
  };

  const tap = async (i, t0) => {
    status.textContent = '';
    const want = !shown[i];
    if (mode === 'broken') {
      if (pending[i]) return;
      pending[i] = 1;
      paint();
      try {
        await request(i, want);
        shown[i] = want;
        recordTiming(t0);
      } catch {
        fail(i, want);
      } finally {
        pending[i] = 0;
        paint();
      }
      return;
    }
    shown[i] = want;
    paint();
    recordTiming(t0);
    if (pending[i]) return;
    pending[i] = 1;
    while (shown[i] !== confirmed[i]) {
      const next = shown[i];
      try {
        confirmed[i] = await request(i, next);
      } catch {
        shown[i] = confirmed[i];
        fail(i, next);
        break;
      }
    }
    pending[i] = 0;
    if (!ac.signal.aborted) paint();
  };

  stars.forEach((b, i) => on(b, 'click', (e) => tap(i, e.timeStamp)));
  on(status, 'click', (e) => {
    const btn = e.target.closest('[data-retry]');
    if (!btn) return;
    const i = Number(btn.dataset.retry);
    stars[i].focus();
    tap(i, e.timeStamp);
  });
  paint();
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
