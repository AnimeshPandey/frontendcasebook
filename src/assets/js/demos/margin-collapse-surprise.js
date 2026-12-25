import { wireToggleDemo } from './_demo-utils.js';

const OK = 'var(--casebook-ok)';
const BAD = 'var(--casebook-critical)';

let teardown = null;

const column = (parent) => `
  <div class="dk-flex-1-1-220 dk-min-w-0" data-col>
    <p class="dk-m-b6 dk-mono dk-fs-12 dk-muted">parent: display: ${parent}</p>
    <div class="dk-p-10 dk-border-dashed dk-r-8 dk-bg-surface dk-ink dk-font-13-1-4-system-ui-sans-serif">
      <div class="stack ${parent}" data-stack>
        <p class="intro" data-intro>Two plans, billed monthly.</p>
        <section class="card" data-card><h3 data-h>Starter</h3><p>For one person.</p></section>
        <section class="card" data-card><h3>Team</h3><p>For up to ten people.</p></section>
      </div>
    </div>
    <table class="dk-w-full dk-mt-8 dk-collapse dk-fs-12-5 dk-ink"><tbody data-out></tbody></table>
  </div>`;

function setup(vp, mode) {
  teardown?.();
  const ac = new AbortController();
  teardown = () => ac.abort();
  const fixed = mode === 'fixed';

  vp.innerHTML = `
    <style>
      .cbk-mc .stack.flex { display:flex; flex-direction:column; }
      .cbk-mc .card { background:var(--casebook-surface-2); border-radius:8px; }
      .cbk-mc .card p { margin:0; }
      ${fixed ? `
      .cbk-mc .intro { margin:0; }
      .cbk-mc .stack > * + * { margin-block-start:24px; }
      .cbk-mc .card { display:flow-root; padding:16px 14px; }
      .cbk-mc .card h3 { margin:0 0 8px; font-size:15px; }` : `
      .cbk-mc .intro { margin:0 0 16px; }
      .cbk-mc .card { margin:24px 0; padding:0 14px 14px; }
      .cbk-mc .card h3 { margin:20px 0 8px; font-size:15px; }`}
    </style>
    <pre class="dk-m-b10 dk-p-8-10 dk-r-6 dk-bg dk-border dk-mono dk-fs-12 dk-ink dk-overflow-x-auto">${fixed
      ? '.stack > * + * { margin-block-start: 24px; }\n.card { display: flow-root; padding: 16px 14px; }\n.card h3 { margin: 0 0 8px; }'
      : '.intro { margin: 0 0 16px; }\n.card { margin: 24px 0; padding: 0 14px 14px; }\n.card h3 { margin: 20px 0 8px; }'}</pre>
    <div class="cbk-mc dk-flex dk-wrap dk-gap-16">${column('block')}${column('flex')}</div>
    <p class="dk-m-t10 dk-fs-13 dk-ink" data-summary role="status"></p>`;

  const measure = () => {
    const results = [...vp.querySelectorAll('[data-stack]')].map((stack) => {
      const [c1, c2] = stack.querySelectorAll('[data-card]');
      const r = (el) => el.getBoundingClientRect();
      return {
        stack,
        intro: Math.round(r(c1).top - r(stack.querySelector('[data-intro]')).bottom),
        inside: Math.round(r(stack.querySelector('[data-h]')).top - r(c1).top),
        between: Math.round(r(c2).top - r(c1).bottom),
      };
    });
    results.forEach((m) => {
      const row = (label, v, bad) => `<tr class="dk-border-b"><td class="dk-p-4-6-4-0">${label}</td><td class="dk-p-4-0 dk-text-right dk-fw-600 ${bad ? 'dk-bad' : 'dk-c-inherit'}">${v}px</td></tr>`;
      m.stack.closest('[data-col]').querySelector('[data-out]').innerHTML =
        row('Intro to first card', m.intro, false) + row('Card edge to its heading', m.inside, m.inside === 0) + row('Between the cards', m.between, false);
    });
    const [a, b] = results;
    const same = a.intro === b.intro && a.inside === b.inside && a.between === b.between;
    const out = vp.querySelector('[data-summary]');
    out.style.color = same ? OK : BAD; out.dataset.mark = same ? 'ok' : 'bad';
    out.textContent = same
      ? 'Same components, same spacing under a block or a flex parent.'
      : `Same components, different spacing. Under the block parent the heading's margin escapes the card (${a.inside}px inside), and under flex nothing collapses (${b.between}px between cards).`;
  };
  measure();
  const ro = new ResizeObserver(measure);
  vp.querySelectorAll('[data-stack]').forEach((s) => ro.observe(s));
  ac.signal.addEventListener('abort', () => ro.disconnect());
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
