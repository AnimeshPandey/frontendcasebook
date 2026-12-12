import { wireToggleDemo, PRM } from './_demo-utils.js';

const LIMIT = 3;
const WINDOW = 6000;
const LATENCY = 300;
const USER_RETRY = 1000;
const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'padding:7px 14px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const PROMPTS = ['Summarise this thread', 'Draft a reply', 'Make it shorter', 'Translate to Spanish', 'Add a sign-off', 'Check the tone'];

let teardown = null;

function setup(vp, mode) {
  teardown?.();
  const ac = new AbortController();
  const timers = new Set();
  let raf = 0;
  teardown = () => { ac.abort(); timers.forEach(clearTimeout); cancelAnimationFrame(raf); };
  const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); };
  const fixed = mode === 'fixed';

  vp.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
      <button type="button" data-send style="${BTN}position:relative;overflow:hidden;min-width:9.5em;"><span data-bar aria-hidden="true" style="position:absolute;inset:0 auto 0 0;width:0;background:rgba(184,86,47,.18);"></span><span data-label style="position:relative;">Send next prompt</span></button>
      <button type="button" data-burst style="${BTN}">Send all 6 quickly</button>
    </div>
    <p style="margin:8px 0 0;font-size:12px;color:var(--casebook-ink-muted);">Simulated API: ${LIMIT} requests per ${WINDOW / 1000} seconds, then 429 with Retry-After.</p>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:10px;margin-top:10px;">
      <ol data-list aria-label="Prompts" style="margin:0;padding:10px 10px 10px 28px;min-height:150px;border:1px solid var(--casebook-border);border-radius:10px;font-size:13px;color:var(--casebook-ink);"></ol>
      <div>
        <div data-toasts aria-live="polite" style="display:grid;gap:6px;min-height:${fixed ? 0 : 60}px;"></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:8px;font-size:12px;">
          <div style="padding:6px 8px;border:1px solid var(--casebook-border);border-radius:8px;"><div style="color:var(--casebook-ink-muted);">Requests sent</div><div data-req style="font-size:18px;font-weight:700;">0</div></div>
          <div style="padding:6px 8px;border:1px solid var(--casebook-border);border-radius:8px;"><div style="color:var(--casebook-ink-muted);">429 responses</div><div data-429 style="font-size:18px;font-weight:700;">0</div></div>
          <div style="padding:6px 8px;border:1px solid var(--casebook-border);border-radius:8px;"><div style="color:var(--casebook-ink-muted);">Error toasts shown</div><div data-toastn style="font-size:18px;font-weight:700;">0</div></div>
          <div style="padding:6px 8px;border:1px solid var(--casebook-border);border-radius:8px;"><div style="color:var(--casebook-ink-muted);">Answered</div><div data-done style="font-size:18px;font-weight:700;">0 of 0</div></div>
        </div>
      </div>
    </div>
    <p data-status role="status" style="margin:8px 0 0;font-size:13px;color:var(--casebook-ink);"></p>`;

  const $ = (s) => vp.querySelector(s);
  const list = $('[data-list]');
  const sendBtn = $('[data-send]');
  const accepted = [];
  const msgs = [];
  const stats = { req: 0, r429: 0, toasts: 0 };
  let t0 = 0;
  let cooldownUntil = 0;
  let cooldownTotal = 1;
  let inFlight = false;
  let pending = 0;

  const server = () => new Promise((resolve) => {
    const now = performance.now();
    while (accepted.length && accepted[0] <= now - WINDOW) accepted.shift();
    const res = accepted.length < LIMIT
      ? (accepted.push(now), { status: 200 })
      : { status: 429, retryAfter: Math.ceil((accepted[0] + WINDOW - now) / 1000) };
    stats.req++;
    later(() => resolve(res), LATENCY);
  });

  const icon = { queued: '⏳ waiting', sending: '… sending', sent: '✓ answered', failed: '✗ failed' };
  const render = () => {
    list.innerHTML = msgs.map((m) => `<li style="margin:3px 0;"><span>${m.text}</span> <span style="color:${m.state === 'sent' ? OK : m.state === 'failed' ? BAD : 'var(--casebook-ink-muted)'};font-size:12px;">${icon[m.state]}${m.tries > 1 ? `, attempt ${m.tries}` : ''}</span></li>`).join('');
    $('[data-req]').textContent = stats.req;
    $('[data-429]').textContent = stats.r429;
    $('[data-429]').style.color = stats.r429 > 1 ? BAD : 'var(--casebook-ink)';
    $('[data-toastn]').textContent = stats.toasts;
    $('[data-toastn]').style.color = stats.toasts ? BAD : OK;
    const done = msgs.filter((m) => m.state === 'sent').length;
    $('[data-done]').textContent = `${done} of ${msgs.length}`;
    if (msgs.length && done === msgs.length && !pending) $('[data-status]').textContent = `All ${done} answered after ${((performance.now() - t0) / 1000).toFixed(1)} s.`;
  };

  const toast = () => {
    stats.toasts++;
    const box = $('[data-toasts]');
    box.insertAdjacentHTML('afterbegin', `<div style="padding:7px 10px;border-radius:6px;background:#3a1f1a;color:#fff;font-size:12.5px;">Something went wrong. Please try again.</div>`);
    while (box.children.length > 3) box.lastElementChild.remove();
  };

  const cooldownUi = () => {
    const left = cooldownUntil - performance.now();
    if (left <= 0) {
      $('[data-label]').textContent = 'Send next prompt';
      $('[data-bar]').style.width = '0';
      $('[data-status]').textContent = msgs.some((m) => m.state !== 'sent') ? 'Sending the waiting prompts.' : $('[data-status]').textContent;
      raf = 0;
      return;
    }
    $('[data-label]').textContent = `Queued. Sending in ${Math.ceil(left / 1000)} s`;
    if (!PRM) $('[data-bar]').style.width = `${(left / cooldownTotal) * 100}%`;
    raf = requestAnimationFrame(cooldownUi);
  };

  const attempt = async (m) => {
    m.state = 'sending';
    m.tries++;
    render();
    const res = await server();
    if (ac.signal.aborted) return res;
    if (res.status === 200) m.state = 'sent';
    else stats.r429++;
    return res;
  };

  const brokenSend = async (m) => {
    const res = await attempt(m);
    if (ac.signal.aborted || res.status === 200) { render(); return; }
    m.state = 'failed';
    toast();
    render();
    later(() => brokenSend(m), USER_RETRY);
  };

  const pump = async () => {
    if (inFlight || ac.signal.aborted) return;
    const wait = cooldownUntil - performance.now();
    if (wait > 0) { later(pump, wait); return; }
    const m = msgs.find((x) => x.state === 'queued');
    if (!m) return;
    inFlight = true;
    const res = await attempt(m);
    inFlight = false;
    if (ac.signal.aborted) return;
    if (res.status === 429) {
      m.state = 'queued';
      const ms = res.retryAfter * 1000;
      cooldownUntil = performance.now() + ms;
      cooldownTotal = ms;
      $('[data-status]').textContent = `Rate limited. The API asked us to wait ${res.retryAfter} s, so the prompts are queued.`;
      if (!raf) raf = requestAnimationFrame(cooldownUi);
    }
    render();
    pump();
  };

  const send = () => {
    const text = PROMPTS[msgs.length % PROMPTS.length];
    if (!msgs.length) t0 = performance.now();
    const m = { text, state: 'queued', tries: 0 };
    msgs.push(m);
    render();
    if (fixed) pump(); else brokenSend(m);
  };

  sendBtn.addEventListener('click', send, { signal: ac.signal });
  $('[data-burst]').addEventListener('click', () => {
    for (let i = 0; i < PROMPTS.length; i++) { pending++; later(() => { pending--; send(); }, i * 400); }
  }, { signal: ac.signal });
  render();
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
