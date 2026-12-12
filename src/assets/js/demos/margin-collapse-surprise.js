import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const MONO = 'font-family:var(--casebook-mono,monospace);font-size:12px;';

let teardown = null;

const column = (parent) => `
  <div style="flex:1 1 220px;min-width:0;">
    <p style="margin:0 0 6px;${MONO}color:var(--casebook-ink-muted);">parent: display: ${parent}</p>
    <div style="padding:10px;border:1px dashed var(--casebook-border);border-radius:8px;background:#fff;color:#1f1d1a;font:13px/1.4 system-ui,sans-serif;">
      <div class="stack ${parent}" data-stack>
        <p class="intro" data-intro>Two plans, billed monthly.</p>
        <section class="card" data-card><h4 data-h>Starter</h4><p>For one person.</p></section>
        <section class="card" data-card><h4>Team</h4><p>For up to ten people.</p></section>
      </div>
    </div>
    <table style="width:100%;margin-top:8px;border-collapse:collapse;font-size:12.5px;color:var(--casebook-ink);"><tbody data-out></tbody></table>
  </div>`;

function setup(vp, mode) {
  teardown?.();
  const ac = new AbortController();
  teardown = () => ac.abort();
  const fixed = mode === 'fixed';

  vp.innerHTML = `
    <style>
      .cbk-mc .stack.flex { display:flex; flex-direction:column; }
      .cbk-mc .card { background:#eef3f8; border-radius:8px; }
      .cbk-mc .card p { margin:0; }
      ${fixed ? `
      .cbk-mc .intro { margin:0; }
      .cbk-mc .stack > * + * { margin-block-start:24px; }
      .cbk-mc .card { display:flow-root; padding:16px 14px; }
      .cbk-mc .card h4 { margin:0 0 8px; font-size:15px; }` : `
      .cbk-mc .intro { margin:0 0 16px; }
      .cbk-mc .card { margin:24px 0; padding:0 14px 14px; }
      .cbk-mc .card h4 { margin:20px 0 8px; font-size:15px; }`}
    </style>
    <pre style="margin:0 0 10px;padding:8px 10px;border-radius:6px;background:var(--casebook-bg);border:1px solid var(--casebook-border);${MONO}color:var(--casebook-ink);overflow-x:auto;">${fixed
      ? '.stack > * + * { margin-block-start: 24px; }\n.card { display: flow-root; padding: 16px 14px; }\n.card h4 { margin: 0 0 8px; }'
      : '.intro { margin: 0 0 16px; }\n.card { margin: 24px 0; padding: 0 14px 14px; }\n.card h4 { margin: 20px 0 8px; }'}</pre>
    <div class="cbk-mc" style="display:flex;flex-wrap:wrap;gap:16px;">${column('block')}${column('flex')}</div>
    <p data-summary role="status" style="margin:10px 0 0;font-size:13px;color:var(--casebook-ink);"></p>`;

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
      const row = (label, v, bad) => `<tr style="border-bottom:1px solid var(--casebook-border);"><td style="padding:4px 6px 4px 0;">${label}</td><td style="padding:4px 0;text-align:right;font-weight:600;color:${bad ? BAD : 'inherit'};">${v}px</td></tr>`;
      m.stack.closest('div[style*="flex:1"]').querySelector('[data-out]').innerHTML =
        row('Intro to first card', m.intro, false) + row('Card edge to its heading', m.inside, m.inside === 0) + row('Between the cards', m.between, false);
    });
    const [a, b] = results;
    const same = a.intro === b.intro && a.inside === b.inside && a.between === b.between;
    const out = vp.querySelector('[data-summary]');
    out.style.color = same ? OK : BAD;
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
