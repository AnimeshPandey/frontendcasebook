import { wireToggleDemo, PRM } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const ROOM = [
  [0.5, 3, 'You', 'Book a table for two at seven.'],
  [3.5, 6.5, 'TV', 'And tomorrow will be mostly cloudy in the north.'],
  [7, 8.5, 'Colleague', 'Are you coming to lunch?'],
  [9, 11, 'You', 'Actually, make it eight.'],
];
const LENGTH = 12;

function setup(vp, mode) {
  vp._run = Symbol();
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">You're in a shared office with the TV on. Press "Play the room". ${fixed ? 'Hold the mic button, or hold Space on it, while <strong>You</strong> is speaking. Release to send; press Escape or slide off to cancel.' : 'The mic is always listening.'}</p>
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;align-items:center;">
      <button type="button" data-play style="${BTN}font-weight:600;">Play the room</button>
      ${fixed ? `<button type="button" data-mic aria-pressed="false" style="${BTN}flex:1 1 100%;touch-action:none;user-select:none;">🎙 Hold to talk</button>` : `<span style="font-size:13px;color:${BAD};">● Listening</span>`}
    </div>
    <div aria-hidden="true" style="height:6px;margin-top:8px;background:var(--casebook-border);border-radius:3px;"><div data-bar style="height:100%;width:0;background:var(--casebook-accent);border-radius:3px;"></div></div>
    <ol data-room style="margin:6px 0 0;padding-inline-start:20px;font-size:12.5px;line-height:1.7;">${ROOM.map(([, , who, text]) => `<li><strong>${who}:</strong> ${text}</li>`).join('')}</ol>
    <div data-out role="status" style="margin-top:6px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></div>`;
  const $ = (s) => vp.querySelector(s);
  const items = [...vp.querySelectorAll('[data-room] li')];
  const holds = [];
  let t0 = 0;
  let holding = null;
  const now = () => (t0 ? (performance.now() - t0) / 1000 : 0);

  const mic = $('[data-mic]');
  if (mic) {
    const start = () => { if (!t0 || holding !== null) return; holding = now(); mic.setAttribute('aria-pressed', 'true'); mic.textContent = '● Recording, release to send'; mic.style.borderColor = BAD; };
    const stop = (send) => { if (holding === null) return; if (send) holds.push([holding, now()]); holding = null; mic.setAttribute('aria-pressed', 'false'); mic.textContent = send ? '🎙 Hold to talk' : '🎙 Cancelled, hold to talk'; mic.style.borderColor = 'var(--casebook-border)'; };
    mic.addEventListener('pointerdown', (e) => { mic.setPointerCapture?.(e.pointerId); start(); });
    mic.addEventListener('pointerup', (e) => { const r = mic.getBoundingClientRect(); stop(e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom); });
    mic.addEventListener('pointercancel', () => stop(false));
    mic.addEventListener('keydown', (e) => { if (e.key === ' ' && !e.repeat) { e.preventDefault(); start(); } if (e.key === 'Escape') stop(false); });
    mic.addEventListener('keyup', (e) => { if (e.key === ' ') { e.preventDefault(); stop(true); } });
  }

  $('[data-play]').addEventListener('click', (e) => {
    e.currentTarget.disabled = true;
    const run = (vp._run = Symbol());
    t0 = performance.now();
    const tick = () => {
      if (vp._run !== run) return;
      const t = now();
      if (!PRM) $('[data-bar]').style.width = `${Math.min(100, (t / LENGTH) * 100)}%`;
      items.forEach((li, i) => { li.style.fontWeight = t >= ROOM[i][0] && t <= ROOM[i][1] ? '700' : '400'; });
      if (t < LENGTH) { requestAnimationFrame(tick); return; }
      $('[data-bar]').style.width = '100%';
      const heard = fixed ? ROOM.filter(([a, b]) => holds.some(([h0, h1]) => h0 < b && h1 > a)) : ROOM;
      const strangers = heard.filter((r) => r[2] !== 'You').length;
      $('[data-out]').innerHTML = `Sent to the assistant: ${heard.length ? heard.map((r) => `"${r[3]}"`).join(' ') : 'nothing'}<br>${strangers
        ? `<strong style="color:${BAD};">${strangers} of those weren't you.</strong> The assistant now thinks you asked about the weather and lunch, and the TV and your colleague were sent to a server.`
        : heard.length ? `<strong style="color:${OK};">Only your words were sent</strong>, and only while you held the button.` : 'Hold the mic button while You is speaking, then play the room again by toggling the version.'}`;
    };
    requestAnimationFrame(tick);
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
