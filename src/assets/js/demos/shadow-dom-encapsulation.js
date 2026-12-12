import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const ACCENTS = ['#2F6FDE', '#0F7B6C', '#8A4FBF'];

const HOST_CSS = `
.sdh{font-family:Georgia,'Times New Roman',serif;line-height:1.7;color:var(--casebook-ink);}
.sdh button{background:#E83E8C;color:#fff;text-transform:uppercase;letter-spacing:.14em;border:0;border-radius:0;padding:2px 4px;font-size:11px;}
.sdh .fw-title{font-size:17px;}`;

const WIDGET_CSS = `
.fw{width:min(260px,100%);border:1px solid #d0d4da;border-radius:10px;background:#fff;color:#1d1d1f;font:13px/1.4 system-ui,sans-serif;overflow:hidden;}
.fw-title{margin:0;padding:8px 12px;background:var(--fw-accent,#2F6FDE);color:#fff;font:600 14px/1.3 system-ui,sans-serif;}
.fw-body{padding:10px 12px;}
.fw-body textarea{display:block;box-sizing:border-box;width:100%;font:inherit;font-size:16px;border:1px solid #c4c8ce;border-radius:6px;padding:6px;}
.fw-send{margin-top:8px;padding:8px 14px;border:0;border-radius:8px;background:var(--fw-accent,#2F6FDE);color:#fff;font:600 13px system-ui,sans-serif;cursor:pointer;}`;

const WIDGET = `<div class="fw"><h4 class="fw-title">Send feedback</h4><div class="fw-body"><textarea rows="2" aria-label="Your feedback">Love the new checkout</textarea><button type="button" class="fw-send" part="send">Send</button></div></div>`;

function setup(vp, mode) {
  vp.innerHTML = `<style>${HOST_CSS}</style>
    <div style="display:flex;flex-wrap:wrap;gap:8px;">
      <button type="button" data-accent style="${BTN}font-weight:600;">Change the brand colour</button>
    </div>
    <div class="sdh" data-host style="margin-top:10px;padding:12px;border:1px solid var(--casebook-border);border-radius:10px;background:var(--casebook-bg);">
      <div style="font-size:11px;font-family:system-ui,sans-serif;color:var(--casebook-ink-muted);">A customer's page, with its own CSS</div>
      <h4 class="fw-title" data-page-title style="margin:4px 0 6px;">Our spring collection</h4>
      <p style="margin:0 0 10px;font-size:14px;">New jackets and boots, in store now.</p>
      <div data-slot></div>
    </div>
    <ul data-report style="margin:8px 0 0;padding-left:18px;font-size:12.5px;line-height:1.6;color:var(--casebook-ink);"></ul>`;

  const $ = (s) => vp.querySelector(s);
  const host = $('[data-host]');
  const slot = $('[data-slot]');
  let accent = 0;
  host.style.setProperty('--fw-accent', ACCENTS[accent]);

  let send;
  if (mode === 'broken') {
    slot.innerHTML = `<style>${WIDGET_CSS}</style>${WIDGET}`;
    send = slot.querySelector('.fw-send');
  } else {
    const el = document.createElement('feedback-box-demo');
    el.style.display = 'block';
    const root = el.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>:host{all:initial;display:block;}${WIDGET_CSS}</style>${WIDGET}`;
    slot.append(el);
    send = root.querySelector('.fw-send');
  }

  const report = () => {
    const s = getComputedStyle(send);
    const pink = s.textTransform === 'uppercase';
    const t = getComputedStyle($('[data-page-title]'));
    const leaked = t.backgroundColor !== 'rgba(0, 0, 0, 0)';
    const li = (bad, text) => `<li style="color:${bad ? BAD : OK};">${text}</li>`;
    $('[data-report]').innerHTML = [
      li(pink, pink ? 'Send button: the page\'s <code>button</code> rule reached in (pink, uppercase).' : 'Send button: only the widget\'s own styles apply.'),
      li(leaked, leaked ? 'Page heading: the widget\'s <code>.fw-title</code> rule leaked out and restyled it.' : 'Page heading: untouched by the widget.'),
      li(false, `Brand colour: <code>--fw-accent</code> reached the widget (${ACCENTS[accent]}).`),
    ].join('');
  };

  $('[data-accent]').addEventListener('click', () => {
    accent = (accent + 1) % ACCENTS.length;
    host.style.setProperty('--fw-accent', ACCENTS[accent]);
    report();
  });
  report();
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
