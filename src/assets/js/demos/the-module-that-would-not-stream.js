import { wireToggleDemo } from './_demo-utils.js';

// A module that exports add(a, b), written out as bytes.
export const BYTES = new Uint8Array([
  0, 97, 115, 109, 1, 0, 0, 0,
  1, 7, 1, 96, 2, 127, 127, 1, 127,
  3, 2, 1, 0,
  7, 7, 1, 3, 97, 100, 100, 0, 0,
  10, 9, 1, 7, 0, 32, 0, 32, 1, 106, 11,
]);

export async function load(type) {
  const response = new Response(BYTES, { headers: { 'Content-Type': type } });
  const { instance } = await WebAssembly.instantiateStreaming(response);
  return instance.exports.add(2, 3);
}

export function initDemo(root) {
  const draw = (vp, type) => {
    vp.innerHTML = `<p class="dk-fs-13 dk-lh-15">A pretend response labels the module <code>${type}</code>.</p>
      <button type="button" class="dk-btn dk-mt-8" data-run>Load the module</button>
      <p class="dk-mt-8 dk-fs-13 dk-lh-15" role="status" data-out></p>`;
    vp.querySelector('[data-run]').addEventListener('click', async () => {
      const out = vp.querySelector('[data-out]');
      try {
        const sum = await load(type);
        out.innerHTML = `Loaded. <code>add(2, 3)</code> returned <strong class="dk-ok">${sum}</strong>.`;
      } catch (error) {
        out.innerHTML = `Failed with <strong class="dk-bad">${error.name}</strong>. Nothing was compiled.`;
      }
    });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, 'application/octet-stream'),
    renderFixed: (vp) => draw(vp, 'application/wasm'),
  });
}
