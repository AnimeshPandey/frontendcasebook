import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const PII = [['email', /[\w.+-]+@[\w-]+\.[\w.]+/g], ['phone', /\b07\d{3} ?\d{6}\b/g], ['postcode', /\b[A-Z]{1,2}\d{1,2} ?\d[A-Z]{2}\b/g], ['card', /\b\d{4} \d{4} \d{4} \d{4}\b/g]];
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const WIDGET = `<!doctype html><body style="font:13px system-ui,sans-serif;margin:6px;color:#222;background:#f3f6fb;">
<strong>Support assistant</strong><div id="m">Waiting for context…</div>
<script>
  addEventListener('message', (e) => {
    let peek;
    try { peek = parent.document.body.innerText.length + ' characters'; } catch (err) { peek = err.name; }
    document.getElementById('m').textContent = 'Hi! I can help with order ' + e.data.orderId + '.';
    parent.postMessage({ cbWidget: { received: e.data, peek } }, '*');
  });
<\/script></body>`;

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <section data-host aria-label="Your account (sample page)" style="padding:8px;border:1px solid var(--casebook-border);border-radius:8px;font-size:12.5px;line-height:1.5;">
      <strong>Your account</strong>
      <div>Sam Okoro · sam@example.com · 07700 900123</div>
      <div>12 Mill Lane, Leeds LS1 4AB</div>
      <label style="display:block;margin-top:4px;">Saved card <input data-card value="4242 4242 4242 4242" readonly style="font:inherit;padding:2px 4px;width:100%;"></label>
      <div>Latest order: A-1042</div>
    </section>
    <button type="button" data-open style="${BTN}font-weight:600;margin-top:8px;">Open the support chat</button>
    <div data-widget style="margin-top:8px;"></div>
    <div data-out role="status" style="margin-top:6px;font-size:13px;line-height:1.6;color:var(--casebook-ink);overflow-wrap:anywhere;"></div>`;
  const $ = (s) => vp.querySelector(s);

  $('[data-open]').addEventListener('click', () => {
    if (!fixed) {
      const host = $('[data-host]');
      const payload = { url: location.pathname, pageText: host.innerText.replace(/\s+/g, ' '), fields: { card: $('[data-card]').value } };
      const text = JSON.stringify(payload);
      const found = PII.flatMap(([kind, re]) => (text.match(re) || []).map((v) => `${kind}: ${v}`));
      $('[data-widget]').innerHTML = `<div style="padding:6px;border:1px solid var(--casebook-border);border-radius:8px;font-size:13px;"><strong>Support assistant</strong><div>Hi Sam! I can see your account. How can I help?</div></div>`;
      $('[data-out]').innerHTML = `<strong style="color:${BAD};">The vendor's script ran inside your page and packed up ${found.length} pieces of personal data as "page context":</strong><br>${found.map((f) => `• ${esc(f)}`).join('<br>')}<br>Payload for vendor-ai.example: <code>${esc(text.slice(0, 140))}…</code><br>In this demo it's shown, not sent. A real script would send it with every chat, on every page it's loaded on.`;
      return;
    }
    const frame = document.createElement('iframe');
    frame.title = 'Support assistant';
    frame.setAttribute('sandbox', 'allow-scripts');
    frame.style.cssText = 'width:100%;height:64px;border:1px solid var(--casebook-border);border-radius:8px;';
    const context = { page: 'Account', orderId: 'A-1042' };
    const onMessage = (e) => {
      if (e.source !== frame.contentWindow || !e.data?.cbWidget) return;
      window.removeEventListener('message', onMessage);
      const r = e.data.cbWidget;
      $('[data-out]').innerHTML = `<strong style="color:${OK};">The widget received only what the page chose to send:</strong> <code>${esc(JSON.stringify(r.received))}</code>. When its script tried to read the page, it got ${esc(r.peek)}. No personal data left the page.`;
    };
    window.addEventListener('message', onMessage);
    frame.addEventListener('load', () => frame.contentWindow.postMessage(context, '*'), { once: true });
    frame.srcdoc = WIDGET;
    $('[data-widget]').replaceChildren(frame);
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
