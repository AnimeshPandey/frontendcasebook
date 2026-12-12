import { wireToggleDemo, PRM } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const ITEMS = ['Desk lamp', 'Notebook', 'Mug', 'Backpack', 'Headphones', 'Plant pot', 'Keyboard', 'Water bottle', 'Sketchbook', 'Phone stand', 'Tote bag', 'Desk mat'];

let teardown = null;

function setup(vp, mode) {
  teardown?.();
  const ac = new AbortController();
  let raf = 0;
  teardown = () => { ac.abort(); cancelAnimationFrame(raf); };
  const fixed = mode === 'fixed';

  vp.innerHTML = `
    <style>
      .cbk-wc { position:relative; z-index:0; display:grid; grid-template-columns:repeat(auto-fill,minmax(130px,1fr)); gap:10px; }
      .cbk-wc :where(div, ul, li, button, p) { margin:0; font:inherit; letter-spacing:normal; text-transform:none; }
      .cbk-wc .card { position:relative; height:96px; padding:10px; border-radius:10px; background:#fff; border:1px solid #ddd8ce; color:#1f1d1a; font:13px/1.35 system-ui,sans-serif; transition:opacity .4s ease, transform .4s ease; }
      .cbk-wc.is-hidden .card { opacity:0; transform:translateY(14px); }
      .cbk-wc.no-anim .card { transition:none; }
      .cbk-wc .card b { display:block; margin-bottom:4px; }
      .cbk-wc .more { padding:3px 8px; border:1px solid #ddd8ce; border-radius:5px; background:#f7f5f0; color:#1f1d1a; font-size:12px; cursor:pointer; }
      .cbk-wc .menu { position:absolute; z-index:10; top:82px; left:10px; width:120px; padding:4px; list-style:none; border-radius:8px; background:#1f1d1a; color:#fff; box-shadow:0 6px 18px rgba(0,0,0,.25); }
      .cbk-wc .menu li { padding:6px 8px; border-radius:4px; font-size:12.5px; }
      ${fixed ? '' : '.cbk-wc .card { will-change: transform, opacity; }'}
    </style>
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
      <button type="button" data-replay style="${BTN}">Replay the entrance</button>
    </div>
    <div class="cbk-wc" data-grid>
      ${ITEMS.map((n, i) => `<div class="card"><b>${n}</b>$${(i * 7 + 12)}.00${i === 0 ? `<div style="margin-top:8px;"><button type="button" class="more" data-more aria-expanded="true" aria-controls="cbk-wc-menu">More ▾</button></div><ul class="menu" id="cbk-wc-menu" data-menu><li>Edit</li><li>Duplicate</li><li data-last>Delete</li></ul>` : ''}</div>`).join('')}
    </div>
    <p style="margin:10px 0 0;font-family:var(--casebook-mono,monospace);font-size:12px;color:var(--casebook-ink-muted);">${fixed ? 'will-change set by script before the entrance, removed on transitionend' : '.card { will-change: transform, opacity; } in the stylesheet'}</p>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;margin-top:8px;font-size:12.5px;">
      <div style="padding:8px 10px;border:1px solid var(--casebook-border);border-radius:8px;"><div style="color:var(--casebook-ink-muted);">Cards with will-change now</div><div data-count style="font-size:20px;font-weight:700;"></div></div>
      <div style="padding:8px 10px;border:1px solid var(--casebook-border);border-radius:8px;"><div style="color:var(--casebook-ink-muted);">Layer memory they could hold (estimate)</div><div data-mem style="font-size:20px;font-weight:700;"></div></div>
      <div style="padding:8px 10px;border:1px solid var(--casebook-border);border-radius:8px;"><div style="color:var(--casebook-ink-muted);">"Delete" visible above the next row</div><div data-menu-ok style="font-size:20px;font-weight:700;"></div></div>
    </div>`;

  const grid = vp.querySelector('[data-grid]');
  const cards = [...grid.querySelectorAll('.card')];
  const menu = vp.querySelector('[data-menu]');
  const more = vp.querySelector('[data-more]');
  const out = { count: vp.querySelector('[data-count]'), mem: vp.querySelector('[data-mem]'), menu: vp.querySelector('[data-menu-ok]') };
  const set = (el, text, ok) => { el.textContent = text; el.style.color = ok ? OK : BAD; };

  const measure = () => {
    const promoted = cards.filter((c) => getComputedStyle(c).willChange !== 'auto');
    const dpr = window.devicePixelRatio || 1;
    const bytes = promoted.reduce((s, c) => s + c.offsetWidth * c.offsetHeight * dpr * dpr * 4, 0);
    set(out.count, `${promoted.length} of ${cards.length}`, promoted.length === 0);
    set(out.mem, `${(bytes / 1048576).toFixed(1)} MB`, bytes === 0);
    if (menu.hidden) { set(out.menu, 'Menu closed', true); out.menu.style.color = 'var(--casebook-ink-muted)'; return; }
    const r = vp.querySelector('[data-last]').getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    if (y < 0 || y > innerHeight) { set(out.menu, 'Scroll to check', true); out.menu.style.color = 'var(--casebook-ink-muted)'; return; }
    const ok = menu.contains(document.elementFromPoint(x, y));
    set(out.menu, ok ? 'Yes' : 'No, a card covers it', ok);
  };
  const loop = () => { measure(); raf = requestAnimationFrame(loop); };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  let run = null;

  more.addEventListener('click', () => {
    menu.hidden = !menu.hidden;
    more.setAttribute('aria-expanded', String(!menu.hidden));
    measure();
  }, { signal: ac.signal });

  vp.querySelector('[data-replay]').addEventListener('click', () => {
    if (PRM) { measure(); return; }
    grid.classList.add('is-hidden', 'no-anim');
    if (fixed) cards.forEach((c) => { c.style.willChange = 'transform, opacity'; });
    grid.getBoundingClientRect();
    grid.classList.remove('no-anim');
    grid.getBoundingClientRect();
    run?.abort();
    run = new AbortController();
    const { signal } = run;
    ac.signal.addEventListener('abort', () => run.abort(), { signal });
    requestAnimationFrame(() => {
      grid.classList.remove('is-hidden');
      stop();
      loop();
      let left = cards.length;
      cards.forEach((c) => c.addEventListener('transitionend', (e) => {
        if (e.propertyName !== 'transform' || e.target !== c) return;
        if (fixed) c.style.willChange = '';
        if (--left === 0) { stop(); measure(); run.abort(); }
      }, { signal }));
    });
  }, { signal: ac.signal });

  addEventListener('scroll', () => { if (!raf) requestAnimationFrame(measure); }, { passive: true, signal: ac.signal });
  requestAnimationFrame(measure);
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
