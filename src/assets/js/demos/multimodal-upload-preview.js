import { wireToggleDemo } from './_demo-utils.js';

const OK = 'var(--casebook-ok)';
const BAD = 'var(--casebook-critical)';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const UPLINK = 2_000_000 / 8;
// Claude's standard tier: long edge and visual tokens of 28x28 px.
export function fitToModel(W, H, edge = 1568, maxTokens = 1568) {
  let w = Math.min(W, Math.round(W * Math.min(1, edge / Math.max(W, H))));
  const h = (x) => Math.round((x * H) / W);
  while (Math.ceil(w / 28) * Math.ceil(h(w) / 28) > maxTokens) w--;
  return [w, h(w)];
}
const mb = (b) => `${(b / 1e6).toFixed(2)} MB`;
const toBlob = (canvas, q) => new Promise((ok) => canvas.toBlob(ok, 'image/jpeg', q));

async function samplePhoto() {
  const c = document.createElement('canvas');
  c.width = 4032; c.height = 3024;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, c.height);
  g.addColorStop(0, '#8fb3d9'); g.addColorStop(0.55, '#dfe8d0'); g.addColorStop(1, '#4f6b3a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 9000; i++) {
    ctx.fillStyle = `hsl(${90 + Math.random() * 60} 40% ${25 + Math.random() * 40}%)`;
    ctx.fillRect(Math.random() * c.width, c.height * 0.55 + Math.random() * c.height * 0.45, 6 + Math.random() * 30, 6 + Math.random() * 30);
  }
  return toBlob(c, 0.92);
}

async function downscale(file) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const c = document.createElement('canvas');
  [c.width, c.height] = fitToModel(bmp.width, bmp.height);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return { blob: await toBlob(c, 0.85), w: c.width, h: c.height, ow: bmp.width, oh: bmp.height };
}

function setup(vp, mode) {
  vp._run = Symbol();
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
      <button type="button" data-sample style="${BTN}font-weight:600;">Attach a sample photo</button>
      <label style="font-size:13px;max-width:100%;">Or choose your own: <input type="file" accept="image/*" data-file style="font:inherit;font-size:12px;max-width:100%;"></label>
    </div>
    <div data-composer style="margin-top:8px;min-height:90px;padding:8px;border:1px solid var(--casebook-border);border-radius:8px;font-size:13px;display:flex;gap:8px;align-items:flex-start;flex-wrap:wrap;">Message the assistant…</div>
    <div data-out role="status" style="margin-top:6px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></div>`;
  const $ = (s) => vp.querySelector(s);
  const box = $('[data-composer]');
  const out = $('[data-out]');

  async function upload(bytes, onProgress) {
    const run = (vp._run = Symbol());
    const secs = bytes / UPLINK;
    const t0 = performance.now();
    while (performance.now() - t0 < secs * 1000) {
      await new Promise((ok) => setTimeout(ok, 100));
      if (vp._run !== run) return false;
      onProgress(Math.min(1, (performance.now() - t0) / (secs * 1000)));
    }
    return true;
  }

  async function attach(file) {
    const started = performance.now();
    if (!fixed) {
      box.textContent = 'Uploading… (no preview yet)';
      const done = await upload(file.size, (p) => { box.textContent = `Uploading… ${Math.round(p * 100)}% (no preview yet)`; });
      if (!done) return;
      const url = URL.createObjectURL(file);
      box.innerHTML = `<img src="${url}" alt="Attached photo" style="max-height:80px;border-radius:6px;">`;
      out.innerHTML = `<strong style="color:${BAD};">The preview appeared after ${((performance.now() - started) / 1000).toFixed(1)} s</strong>, once all ${mb(file.size)} had gone up at a simulated 2 Mbps. The original goes with whatever metadata the camera saved, and the model shrinks a 12-megapixel 4:3 photo to ${fitToModel(4032, 3024).join('×')} anyway.`;
      return;
    }
    const url = URL.createObjectURL(file);
    box.innerHTML = `<figure style="margin:0;position:relative;"><img src="${url}" alt="Attached photo" style="max-height:80px;border-radius:6px;display:block;"><figcaption data-cap style="font-size:12px;">Preparing…</figcaption></figure><button type="button" data-remove style="${BTN}min-height:32px;">Remove</button>`;
    await box.querySelector('img').decode().catch(() => {});
    const shown = performance.now() - started;
    $('[data-remove]').addEventListener('click', () => { vp._run = Symbol(); URL.revokeObjectURL(url); box.textContent = 'Message the assistant…'; out.textContent = 'Photo removed.'; });
    const small = await downscale(file);
    const done = await upload(small.blob.size, (p) => { const cap = $('[data-cap]'); if (cap) cap.textContent = `Sending ${Math.round(p * 100)}%`; });
    if (!done) return;
    $('[data-cap]').textContent = 'Ready';
    out.innerHTML = `<strong style="color:${OK};">Preview in ${Math.round(shown)} ms</strong>, straight from the file. Resized from ${small.ow}×${small.oh} to ${small.w}×${small.h}: ${mb(file.size)} became ${mb(small.blob.size)}, sent in ${((performance.now() - started) / 1000).toFixed(1)} s. The canvas writes a new file with only the pixels, so camera metadata like GPS location stays behind.`;
  }

  $('[data-sample]').addEventListener('click', async () => { box.textContent = 'Taking a sample photo…'; attach(new File([await samplePhoto()], 'IMG_2041.jpg', { type: 'image/jpeg' })); });
  $('[data-file]').addEventListener('change', (e) => { if (e.target.files[0]) attach(e.target.files[0]); });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
