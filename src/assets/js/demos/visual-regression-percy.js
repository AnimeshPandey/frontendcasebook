import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const W = 300;
const H = 110;

function draw(ctx, { pad, dx, time, mask }) {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  ctx.font = '15px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  let x = 12;
  for (const label of ['Save', 'Cancel']) {
    const w = ctx.measureText(label).width + pad * 2;
    ctx.fillStyle = label === 'Save' ? '#3b5bdb' : '#e9ecef';
    ctx.fillRect(x, 20, w, 36);
    ctx.fillStyle = label === 'Save' ? '#ffffff' : '#212529';
    ctx.fillText(label, x + pad + dx, 38);
    x += w + 8;
  }
  ctx.fillStyle = '#495057';
  ctx.font = '13px system-ui, sans-serif';
  if (mask) { ctx.fillStyle = '#ced4da'; ctx.fillRect(12, 72, 120, 22); } else ctx.fillText(`Last saved ${time}`, 12 + dx, 84);
}

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">${fixed ? 'Baseline and new screenshot: same Docker image, animations off, timestamp masked.' : 'Baseline from a laptop, new screenshot from CI. Nothing is masked.'} The pull request changes the button padding from 12 to 10 px.</p>
    <button type="button" data-run style="${BTN}font-weight:600;margin-top:8px;">Run the visual test</button>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin-top:8px;font-size:12px;">
      <figure style="margin:0;"><canvas data-a width="${W}" height="${H}" style="width:100%;border:1px solid var(--casebook-border);"></canvas><figcaption>Baseline</figcaption></figure>
      <figure style="margin:0;"><canvas data-b width="${W}" height="${H}" style="width:100%;border:1px solid var(--casebook-border);"></canvas><figcaption>New</figcaption></figure>
      <figure style="margin:0;"><canvas data-d width="${W}" height="${H}" style="width:100%;border:1px solid var(--casebook-border);"></canvas><figcaption>Diff (red pixels differ)</figcaption></figure>
    </div>
    <div data-out role="status" style="margin-top:6px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></div>`;
  const $ = (s) => vp.querySelector(s);
  const [a, b, d] = ['[data-a]', '[data-b]', '[data-d]'].map((s) => $(s).getContext('2d', { willReadFrequently: true }));

  $('[data-run]').addEventListener('click', () => {
    draw(a, { pad: 12, dx: 0, time: '10:42', mask: fixed });
    draw(b, { pad: 10, dx: fixed ? 0 : 0.4, time: '10:43', mask: fixed });
    const pa = a.getImageData(0, 0, W, H).data;
    const pb = b.getImageData(0, 0, W, H).data;
    const out = d.createImageData(W, H);
    let diff = 0;
    let textOnly = 0;
    for (let i = 0; i < pa.length; i += 4) {
      const delta = Math.abs(pa[i] - pb[i]) + Math.abs(pa[i + 1] - pb[i + 1]) + Math.abs(pa[i + 2] - pb[i + 2]);
      const hit = delta > 30;
      if (hit) { diff += 1; if (Math.floor(i / 4 / W) > 64) textOnly += 1; }
      out.data[i] = hit ? 220 : 245; out.data[i + 1] = hit ? 40 : 245; out.data[i + 2] = hit ? 40 : 245; out.data[i + 3] = 255;
    }
    d.putImageData(out, 0, 0);
    $('[data-out]').innerHTML = fixed
      ? `<strong style="color:${OK};">${diff.toLocaleString('en-GB')} pixels differ, all around the buttons.</strong> The diff shows exactly what the padding change did, so the reviewer can accept or reject it.`
      : `<strong style="color:${BAD};">${diff.toLocaleString('en-GB')} pixels differ</strong>, ${textOnly.toLocaleString('en-GB')} of them in the timestamp line. Text anti-aliasing and the clock change every run, so the team had learned to press Accept without looking.`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
