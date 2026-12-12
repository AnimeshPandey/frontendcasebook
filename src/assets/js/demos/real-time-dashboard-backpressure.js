import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const SYMBOLS = ['ACME', 'BOLT', 'CRUX', 'DYNA', 'ECHO', 'FLUX', 'GRID', 'HALO'];
const RATE = 250;
const RENDER_MS = 5;
const RUN_MS = 8000;
const block = (ms) => { const end = performance.now() + ms; while (performance.now() < end) { /* layout and paint work */ } };

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <button type="button" data-start style="${BTN}font-weight:600;">Open the live prices feed</button>
    <table style="border-collapse:collapse;width:100%;margin-top:8px;font-size:12.5px;font-variant-numeric:tabular-nums;">
      <tbody data-rows>${SYMBOLS.map((s) => `<tr><th scope="row" style="text-align:start;padding:2px 6px;font-weight:500;">${s}</th><td data-p="${s}" style="text-align:end;padding:2px 6px;">-</td></tr>`).join('')}</tbody>
    </table>
    <div aria-hidden="true" data-meter style="margin-top:6px;font-size:12.5px;"></div>
    <div data-out role="status" style="margin-top:6px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></div>`;
  const $ = (s) => vp.querySelector(s);
  const cells = Object.fromEntries(SYMBOLS.map((s) => [s, vp.querySelector(`[data-p="${s}"]`)]));
  const prices = Object.fromEntries(SYMBOLS.map((s, i) => [s, 100 + i * 7]));

  $('[data-start]').addEventListener('click', (e) => {
    e.currentTarget.disabled = true;
    const run = (vp._run = Symbol());
    const inbox = [];
    const latest = new Map();
    let produced = 0;
    let rendered = 0;
    let worstLag = 0;
    let lastShown = performance.now();
    const t0 = performance.now();
    const live = () => vp._run === run && vp.isConnected;

    const arrive = () => {
      const due = Math.floor(((performance.now() - t0) / 1000) * RATE);
      while (produced < due) {
        const s = SYMBOLS[produced % SYMBOLS.length];
        prices[s] = +(prices[s] + (Math.random() - 0.5)).toFixed(2);
        inbox.push({ s, p: prices[s], sent: t0 + (produced / RATE) * 1000 });
        produced += 1;
      }
    };
    const paint = (msgs) => {
      for (const m of msgs) cells[m.s].textContent = m.p.toFixed(2);
      block(RENDER_MS);
      rendered += 1;
      lastShown = msgs.at(-1).sent;
      worstLag = Math.max(worstLag, performance.now() - lastShown);
    };
    const meter = () => {
      $('[data-meter]').textContent = `Waiting messages: ${inbox.length}. Prices on screen are ${Math.max(0, Math.round(performance.now() - lastShown))} ms old.`;
    };

    if (fixed) {
      const frame = () => {
        if (!live()) return;
        arrive();
        while (inbox.length) { const m = inbox.shift(); latest.set(m.s, m); }
        if (latest.size) { paint([...latest.values()].sort((a, b) => a.sent - b.sent)); latest.clear(); }
        meter();
        if (performance.now() - t0 < RUN_MS) requestAnimationFrame(frame);
        else finish();
      };
      requestAnimationFrame(frame);
    } else {
      const ch = new MessageChannel();
      ch.port1.onmessage = () => {
        if (!live()) return;
        arrive();
        if (inbox.length) paint([inbox.shift()]);
        meter();
        if (performance.now() - t0 < RUN_MS) ch.port2.postMessage(0);
        else finish();
      };
      ch.port2.postMessage(0);
    }

    function finish() {
      $('[data-out]').innerHTML = fixed
        ? `<strong style="color:${OK};">${produced} messages, ${rendered} renders.</strong> Each frame merged everything that arrived into the latest price per symbol and drew once. Prices were never more than ${Math.round(worstLag)} ms old.`
        : `<strong style="color:${BAD};">${produced} messages arrived, ${rendered} were drawn, ${inbox.length} still waiting.</strong> One render per message couldn't keep up with ${RATE} a second, so the table fell ${Math.round(worstLag / 100) / 10} s behind the market and kept falling.`;
    }
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
