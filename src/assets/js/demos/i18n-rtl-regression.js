import { wireToggleDemo } from './_demo-utils.js';

const OK = 'var(--casebook-ok)';
const BAD = 'var(--casebook-critical)';
const PANES = [
  { dir: 'ltr', lang: 'en', label: 'English', inbox: 'Inbox', preview: 'Did you review the new design?', files: 'new files' },
  { dir: 'rtl', lang: 'ar', label: 'العربية', inbox: 'البريد الوارد', preview: 'هل راجعت التصميم الجديد؟', files: 'ملفات جديدة' },
];
const NAME = 'سارة';
const ARROW = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" stroke-width="2"/></svg>';

const CSS = {
  broken: `.av{margin-right:12px}.time{margin-left:auto}.preview{text-align:left}`,
  fixed: `.av{margin-inline-end:12px}.time{margin-inline-start:auto}.preview{text-align:start}[dir="rtl"] .back svg{transform:scaleX(-1)}`,
};

let teardown = null;

function pane(p, fixed) {
  const name = fixed ? `<bdi data-name>${NAME}</bdi>` : `<span data-name>${NAME}</span>`;
  return `<section class="pane" dir="${p.dir}" lang="${p.lang}" data-pane="${p.dir}">
    <div class="tag" dir="ltr">${p.label} (dir="${p.dir}")</div>
    <div class="bar"><span class="back" data-back>${ARROW}</span><span>${p.inbox}</span></div>
    <div class="row" data-row>
      <div class="av" data-av aria-hidden="true">س</div>
      <div class="body" data-body>
        <div class="line"><strong data-who>${NAME}</strong><span class="time" data-time>10:42</span></div>
        <div class="preview" data-preview><span data-ptext>${p.preview}</span></div>
      </div>
    </div>
    <p class="note">${name}: <span data-count>3</span> ${p.files}</p>
    <ul class="checks" data-checks dir="ltr"></ul>
  </section>`;
}

function measure(sec) {
  const rtl = sec.dir === 'rtl';
  const r = (sel) => sec.querySelector(sel).getBoundingClientRect();
  const av = r('[data-av]');
  const who = r('[data-who]');
  const row = r('[data-row]');
  const time = r('[data-time]');
  const ptext = r('[data-ptext]');
  const body = r('[data-body]');
  const gap = Math.round(rtl ? av.left - who.right : who.left - av.right);
  const endGap = Math.round(rtl ? time.left - row.left - 12 : row.right - 12 - time.right);
  const alignGap = Math.round(rtl ? body.right - ptext.right : ptext.left - body.left);
  const m = new DOMMatrixReadOnly(getComputedStyle(sec.querySelector('[data-back] svg')).transform);
  const pointsBack = rtl ? m.a < 0 : m.a > 0;
  const name = r('[data-name]');
  const count = r('[data-count]');
  const order = rtl ? count.right <= name.left + 1 : count.left >= name.right - 1;
  return [
    [`Space between avatar and name: ${gap}px`, gap === 12],
    [`Time at the row's end: ${endGap === 0 ? 'yes' : `no, ${Math.abs(endGap)}px short`}`, endGap === 0],
    [`Preview starts at the ${rtl ? 'right' : 'left'} edge: ${alignGap === 0 ? 'yes' : 'no'}`, alignGap === 0],
    [`Back arrow points ${rtl ? 'right' : 'left'}: ${pointsBack ? 'yes' : 'no'}`, pointsBack],
    [`"3" reads after the name: ${order ? 'yes' : 'no'}`, order],
  ];
}

function setup(vp, mode) {
  teardown?.();
  const ac = new AbortController();
  let ro = null;
  teardown = () => { ac.abort(); ro?.disconnect(); };
  const fixed = mode === 'fixed';

  vp.innerHTML = `
    <style>
      .cbk-rtl { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr)); gap:12px; }
      .cbk-rtl :where(section, div, p, ul, li, strong, span) { margin:0; padding:0; font:inherit; letter-spacing:normal; text-transform:none; }
      .cbk-rtl .pane { border:1px solid var(--casebook-border); border-radius:10px; padding:10px; background:var(--casebook-bg); font:13.5px/1.45 system-ui,'Segoe UI',Tahoma,sans-serif; color:var(--casebook-ink); }
      .cbk-rtl .tag { font:12px/1.4 var(--casebook-mono,monospace); color:var(--casebook-ink-muted); margin-bottom:6px; }
      .cbk-rtl .bar { display:flex; align-items:center; gap:6px; padding:6px 8px; border-radius:6px; background:var(--casebook-ink); color:var(--casebook-bg); font-weight:600; }
      .cbk-rtl .back { display:inline-flex; }
      .cbk-rtl .row { display:flex; align-items:flex-start; margin-top:8px; padding:10px 12px; border-radius:8px; background:var(--casebook-surface); color:var(--casebook-ink); }
      .cbk-rtl .av { flex:none; width:36px; height:36px; border-radius:50%; display:grid; place-items:center; background:var(--casebook-accent); color:var(--casebook-accent-contrast); font-weight:700; }
      .cbk-rtl .body { flex:1; min-width:0; }
      .cbk-rtl .line { display:flex; align-items:baseline; gap:0; }
      .cbk-rtl .time { color:var(--casebook-ink-muted); font-size:12px; }
      .cbk-rtl .preview { color:var(--casebook-ink-muted); font-size:13px; }
      .cbk-rtl .note { margin-top:8px; font-size:13px; }
      .cbk-rtl .checks { margin-top:8px; list-style:none; font-size:12.5px; }
      .cbk-rtl .checks li { margin:2px 0; }
      .cbk-rtl ${CSS[mode].replace(/}(?=.)/g, '} .cbk-rtl ')}
    </style>
    <div class="cbk-rtl">${PANES.map((p) => pane(p, fixed)).join('')}</div>
    <p style="margin:8px 0 0;font-family:var(--casebook-mono,monospace);font-size:12px;color:var(--casebook-ink-muted);overflow-wrap:anywhere;">${CSS[mode].replace(/</g, '&lt;')}</p>
    <p data-total style="margin:6px 0 0;font-size:13px;"></p>`;

  const render = () => {
    let fails = 0;
    vp.querySelectorAll('[data-pane]').forEach((sec) => {
      const rows = measure(sec);
      fails += rows.filter(([, ok]) => !ok).length;
      sec.querySelector('[data-checks]').innerHTML = rows.map(([t, ok]) => `<li style="color:${ok ? OK : BAD};">${ok ? '✓' : '✗'} ${t}</li>`).join('');
    });
    const total = vp.querySelector('[data-total]');
    total.textContent = fails ? `${fails} layout problems across the two languages.` : 'Both languages lay out correctly.';
    total.style.color = fails ? BAD : OK;
  };
  ro = new ResizeObserver(render);
  ro.observe(vp.querySelector('.cbk-rtl'));
  render();
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
