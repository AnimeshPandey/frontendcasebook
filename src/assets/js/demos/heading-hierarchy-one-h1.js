import { wireToggleDemo } from './_demo-utils.js';

const OK = 'var(--casebook-ok)';
const BAD = 'var(--casebook-critical)';

let teardown = null;

const page = (fixed) => {
  const t = (tag, cls, text) => `<${tag} class="${cls}" data-title>${text}</${tag}>`;
  const sec = (text) => (fixed ? t('h2', 't-sec', text) : t('div', 't-sec', text));
  const sub = (text) => (fixed ? t('h3', 't-sub', text) : t('div', 't-sub', text));
  return `
    <header class="hd">${fixed ? '<a href="#" class="t-site">Acme Docs</a>' : '<h1 class="t-site">Acme Docs</h1>'}<span>Guides · API · Changelog</span></header>
    <div class="cols">
      <div class="hh-main">
        ${t('h1', 't-page', 'Install the CLI')}
        <p>The CLI deploys and inspects your Acme projects from a terminal.</p>
        ${sec('Requirements')}
        <p>Node 20 or later, and an Acme account with a deploy token.</p>
        ${sec('Install')}
        ${sub('macOS')}
        <p><code>brew install acme-cli</code></p>
        ${sub('Windows')}
        <p><code>winget install Acme.Cli</code></p>
        ${sec('Configure')}
        <p>Run <code>acme login</code> once. Your token is stored in the system keychain.</p>
        <div class="tip">${fixed ? '<strong class="t-tip">Tip</strong>' : '<h5 class="t-tip">Tip</h5>'} Set <code>ACME_PROFILE</code> to switch accounts per shell.</div>
      </div>
      <aside>
        ${fixed ? t('h2', 't-side', 'Related articles') : t('h4', 't-side', 'Related articles')}
        <ul><li><a href="#">Deploy from CI</a></li><li><a href="#">Rotate tokens</a></li><li><a href="#">Uninstall</a></li></ul>
      </aside>
    </div>`;
};

function setup(vp, mode) {
  teardown?.();
  const ac = new AbortController();
  teardown = () => ac.abort();
  const fixed = mode === 'fixed';

  vp.innerHTML = `
    <style>
      .cbk-hh { position:relative; height:300px; overflow:auto; border:1px solid var(--casebook-border); border-radius:10px; background:var(--casebook-surface); color:var(--casebook-ink); font:13px/1.45 system-ui,sans-serif; }
      .cbk-hh :where(h1, h2, h3, h4, h5) { margin:0; font:inherit; }
      .cbk-hh .t-site, .cbk-hh .t-page, .cbk-hh .t-sec, .cbk-hh .t-sub, .cbk-hh .t-side, .cbk-hh .t-tip { font-family:system-ui,sans-serif; line-height:1.3; color:var(--casebook-ink); letter-spacing:normal; text-transform:none; margin:0; }
      .cbk-hh .hd { display:flex; flex-wrap:wrap; gap:4px 14px; align-items:baseline; padding:8px 12px; background:var(--casebook-surface-2); border-bottom:1px solid var(--casebook-border); color:var(--casebook-ink-muted); font-size:12px; }
      .cbk-hh .t-site { font-size:14px; font-weight:700; color:var(--casebook-ink); text-decoration:none; }
      .cbk-hh .cols { display:flex; flex-wrap:wrap; gap:8px 20px; padding:10px 12px 14px; }
      .cbk-hh .hh-main { flex:1 1 240px; min-width:0; }
      .cbk-hh aside { flex:1 1 140px; }
      .cbk-hh p { margin:4px 0 10px; }
      .cbk-hh .t-page { font-size:20px; font-weight:700; }
      .cbk-hh .t-sec { font-size:15.5px; font-weight:700; margin:6px 0 0; }
      .cbk-hh .t-sub { font-size:13.5px; font-weight:700; margin:0; }
      .cbk-hh .t-side { font-size:11px; font-weight:700; letter-spacing:.06em; text-transform:uppercase; color:var(--casebook-ink-muted); }
      .cbk-hh .t-tip { display:inline; font-size:13px; font-weight:700; }
      .cbk-hh .tip { margin:4px 0 10px; padding:6px 8px; border-left:3px solid var(--casebook-warn); background:var(--casebook-surface-2); }
      .cbk-hh ul { margin:6px 0 0; padding-left:16px; }
      .cbk-hh a { color:var(--casebook-accent); }
      .cbk-hh code { font-size:12px; }
      .cbk-hh .is-hit { outline:3px solid var(--casebook-accent); outline-offset:2px; border-radius:2px; }
      .cbk-hh-list button { all:unset; cursor:pointer; display:block; padding:3px 6px; border-radius:4px; font-size:12.5px; }
      .cbk-hh-list button:hover { background:var(--casebook-border); }
      .cbk-hh-list button:focus-visible { outline:2px solid var(--casebook-accent); }
    </style>
    <div class="cbk-hh" data-scroller>${page(fixed)}</div>
    <div style="display:flex;flex-wrap:wrap;gap:12px 24px;margin-top:12px;">
      <div style="flex:1 1 220px;min-width:0;">
        <p style="margin:0 0 4px;font-size:12.5px;font-weight:600;color:var(--casebook-ink);">Headings list (what a screen reader offers)</p>
        <ol class="cbk-hh-list" data-list style="margin:0;padding:0;list-style:none;font-family:var(--casebook-mono,monospace);color:var(--casebook-ink);"></ol>
      </div>
      <ul data-checks style="flex:1 1 220px;margin:0;padding:0;list-style:none;font-size:12.5px;color:var(--casebook-ink);"></ul>
    </div>
    <p data-status role="status" style="margin:10px 0 0;font-size:13px;color:var(--casebook-ink);"></p>`;

  const scroller = vp.querySelector('[data-scroller]');
  const status = vp.querySelector('[data-status]');
  const heads = [...scroller.querySelectorAll('h1, h2, h3, h4, h5, h6')];
  const level = (h) => Number(h.tagName[1]);

  vp.querySelector('[data-list]').innerHTML = heads.map((h, i) =>
    `<li style="padding-left:${(level(h) - 1) * 14}px;"><button type="button" data-i="${i}"><span style="color:var(--casebook-ink-muted);">h${level(h)}</span> ${h.textContent}</button></li>`).join('');

  const h1s = heads.filter((h) => level(h) === 1);
  const skip = heads.findIndex((h, i) => i > 0 && level(h) > level(heads[i - 1]) + 1);
  const missing = [...scroller.querySelectorAll('[data-title]')].filter((el) => !/^H[1-6]$/.test(el.tagName));
  const check = (ok, good, bad) => `<li style="margin:0 0 6px;color:${ok ? OK : BAD};">${ok ? '✓' : '✗'} <span style="color:var(--casebook-ink);">${ok ? good : bad}</span></li>`;
  vp.querySelector('[data-checks]').innerHTML = [
    check(h1s.length === 1, 'One h1: the page title', `${h1s.length} h1 elements: ${h1s.map((h) => h.textContent).join(', ')}`),
    check(skip < 0, 'No skipped levels', skip < 0 ? '' : `Level skipped: h${level(heads[skip - 1])} "${heads[skip - 1].textContent}" to h${level(heads[skip])} "${heads[skip].textContent}"`),
    check(!missing.length, 'Every visible title is a heading', `${missing.length} bold titles aren't headings: ${missing.map((el) => el.textContent).join(', ')}`),
  ].join('');
  status.textContent = `${heads.length} headings a screen reader can jump to.`;

  vp.querySelector('[data-list]').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-i]');
    if (!btn) return;
    const h = heads[btn.dataset.i];
    scroller.querySelector('.is-hit')?.classList.remove('is-hit');
    h.classList.add('is-hit');
    scroller.scrollTop = h.offsetTop - 8;
    status.textContent = `Jumped to h${level(h)} "${h.textContent}".`;
  }, { signal: ac.signal });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
