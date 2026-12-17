import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const ROWS = 500;
const NAMES = ['Ana', 'Ben', 'Chen', 'Dana', 'Eli', 'Fatima', 'Goran', 'Hana'];
const rel = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
const num = new Intl.NumberFormat('en');

function setup(vp, mode) {
  const comments = Array.from({ length: ROWS }, (_, i) => ({ by: NAMES[i % 8], text: `Comment ${i + 1} on the release notes`, mins: ((i + 1) * 7) % 600, likes: ((i + 1) * 37) % 900 }));
  const renders = { App: 0, Composer: 0, List: 0, Sidebar: 0 };
  vp.innerHTML = `
    <label style="display:block;font-size:13px;color:var(--casebook-ink);">Add a comment
      <textarea data-draft rows="2" style="display:block;width:100%;box-sizing:border-box;margin-top:4px;padding:8px;border:1px solid var(--casebook-border);border-radius:6px;font:inherit;background:var(--casebook-bg);color:var(--casebook-ink);"></textarea>
    </label>
    <button type="button" data-post style="${BTN}font-weight:600;margin-top:6px;">Post</button>
    <div data-out role="status" style="margin-top:8px;font-size:13px;line-height:1.6;color:var(--casebook-ink);">Type a few letters.</div>
    <p data-side style="margin:8px 0 0;font-size:12px;color:var(--casebook-ink-muted);"></p>
    <div data-list role="region" tabindex="0" aria-label="Comments" style="margin-top:6px;max-height:160px;overflow:auto;border:1px solid var(--casebook-border);border-radius:8px;font-size:12px;"></div>`;

  const $ = (s) => vp.querySelector(s);
  const renderList = () => {
    renders.List += 1;
    $('[data-list]').innerHTML = comments.map((c) => `<div style="display:flex;justify-content:space-between;gap:8px;padding:4px 8px;border-bottom:1px solid var(--casebook-border);"><span><strong>${c.by}</strong> ${c.text}</span><span style="white-space:nowrap;">${rel.format(-c.mins, 'minute')} · ${num.format(c.likes)} likes</span></div>`).join('');
  };
  const renderSidebar = () => {
    renders.Sidebar += 1;
    const total = comments.reduce((n, c) => n + c.likes, 0);
    $('[data-side]').textContent = `${num.format(comments.length)} comments · ${num.format(total)} likes`;
  };
  const report = (ms) => {
    const counts = Object.entries(renders).map(([k, v]) => `${k} ${v}`).join(' · ');
    $('[data-out]').innerHTML = `Last keystroke: <strong style="color:${ms > 4 ? BAD : OK};">${ms.toFixed(1)} ms</strong> of rendering on this device<br>Renders: ${counts}`;
  };
  renders.App += 1; renders.Composer += 1;
  renderList(); renderSidebar();

  $('[data-draft]').addEventListener('input', () => {
    const t0 = performance.now();
    if (mode === 'broken') { renders.App += 1; renders.Composer += 1; renderList(); renderSidebar(); }
    else renders.Composer += 1;
    report(performance.now() - t0);
  });
  $('[data-post]').addEventListener('click', () => {
    const text = $('[data-draft]').value.trim();
    if (!text) return;
    comments.unshift({ by: 'You', text: text.replace(/[&<>"]/g, ''), mins: 0, likes: 0 });
    $('[data-draft]').value = '';
    const t0 = performance.now();
    renders.App += 1; renders.Composer += 1; renderList(); renderSidebar();
    report(performance.now() - t0);
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
