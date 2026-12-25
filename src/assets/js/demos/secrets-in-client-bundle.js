import { wireToggleDemo } from './_demo-utils.js';

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken(vp) {
      vp.innerHTML = `<div class="dk-p-16">
<p class="dk-fs-11 dk-faint dk-m-b8">Fake API key visible in client bundle.</p>
<pre class="dk-m-0 dk-p-10 dk-bg-surface-2 dk-ink dk-border-bad dk-r-6 dk-fs-11 dk-overflow-auto">const API_KEY = "sk_live_FAKE_EXPOSED_12345";
fetch("/api/data", { headers: { Authorization: API_KEY } });</pre>
<button type="button" id="cbk-go" style="margin-top:10px;padding:7px 14px;border-radius:6px;border:1px solid var(--casebook-border);cursor:pointer;">Call API</button>
<p class="dk-fs-11 dk-bad dk-mt-8">Anyone can read this in DevTools → Sources.</p>
<p id="cbk-msg" class="dk-bad dk-mt-8"></p></div>`;
      vp.querySelector('#cbk-go').addEventListener('click', () => {
        vp.querySelector('#cbk-msg').textContent = 'Simulated request: GET /api/data with Authorization: sk_live_FAKE_EXPOSED_12345';
      });
    },
    renderFixed(vp) {
      vp.innerHTML = `<div class="dk-p-16">
<p class="dk-fs-11 dk-faint dk-m-b8">Browser calls your serverless proxy. No secret in JS.</p>
<pre class="dk-m-0 dk-p-10 dk-bg-surface-2 dk-ink dk-border-1-solid-ok dk-r-6 dk-fs-11 dk-overflow-auto">fetch("/api/proxy/data"); // key lives server-side only</pre>
<button type="button" id="cbk-go" style="margin-top:10px;padding:7px 14px;border-radius:6px;border:1px solid var(--casebook-border);cursor:pointer;">Call proxy</button>
<p class="dk-fs-11 dk-muted dk-mt-8" id="cbk-msg"></p></div>`;
      vp.querySelector('#cbk-go').addEventListener('click', () => {
        vp.querySelector('#cbk-msg').textContent = 'Simulated request: GET /api/proxy/data with no Authorization header. The server adds the key.';
      });
    },
  });
}
