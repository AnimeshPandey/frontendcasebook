const SIGNAL = 'cbk-xss-ran';
const REPORT = `parent.postMessage('${SIGNAL}','*')`;
const PRESETS = [
  ['Image with onerror', `<img src="data:," onerror="${REPORT}">Mallory`],
  ['Script tag', `<script>${REPORT}<\/script>Mallory`],
  ['Details with ontoggle', `<details open ontoggle="${REPORT}"><summary>Mallory</summary></details>`],
  ['Plain name', 'Mallory Ng'],
];
const BTN = 'padding:5px 10px;border-radius:6px;font:inherit;font-size:12.5px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';

const page = (name, sink) => `<!doctype html><meta charset="utf-8">
<style>body{margin:0;padding:10px;font:14px/1.4 system-ui,sans-serif;color:#1f1d1a;background:#fff}a{color:#1f5f9f}</style>
<p id="p"></p>
<script>
const name = ${JSON.stringify(name).replace(/</g, '\\u003c')};
const b = document.createElement('b');
${sink === 'innerHTML' ? "document.getElementById('p').innerHTML = '<b>' + name + '</b> wrote: Looks good to me';" : "b.textContent = name; document.getElementById('p').replaceChildren(b, ' wrote: Looks good to me');"}
<\/script>`;

export function initDemo(root) {
  const host = root.querySelector('[data-runner]');
  if (!host) return;
  host.innerHTML = `
    <div style="margin-top:14px;font-size:13px;color:var(--casebook-ink);">
      <label for="cbk-xss-name" style="display:block;margin-bottom:4px;">Display name</label>
      <input id="cbk-xss-name" spellcheck="false" style="width:100%;box-sizing:border-box;padding:7px 9px;border-radius:6px;border:1px solid var(--casebook-border);background:var(--casebook-bg);color:var(--casebook-ink);font-family:var(--casebook-mono,monospace);font-size:12.5px;">
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin:8px 0;">
        ${PRESETS.map(([label], i) => `<button type="button" data-preset="${i}" style="${BTN}">${label}</button>`).join('')}
        <button type="button" data-render style="${BTN}font-weight:600;">Render</button>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;">
        ${['innerHTML', 'textContent'].map((sink) => `
          <div>
            <div style="font-family:var(--casebook-mono,monospace);font-size:12px;color:var(--casebook-ink-muted);margin-bottom:4px;">${sink}</div>
            <iframe data-sink="${sink}" title="Preview rendered with ${sink}" sandbox="allow-scripts" style="width:100%;height:64px;border:1px solid var(--casebook-border);border-radius:6px;background:#fff;"></iframe>
            <p data-result="${sink}" aria-live="polite" style="margin:4px 0 0;font-size:12.5px;min-height:1.4em;"></p>
          </div>`).join('')}
      </div>
    </div>`;

  const input = host.querySelector('#cbk-xss-name');
  const frames = Object.fromEntries([...host.querySelectorAll('[data-sink]')].map((f) => [f.dataset.sink, f]));
  const results = Object.fromEntries([...host.querySelectorAll('[data-result]')].map((p) => [p.dataset.result, p]));
  const ran = { innerHTML: false, textContent: false };
  input.value = PRESETS[0][1];

  const settle = (sink) => {
    const r = results[sink];
    if (ran[sink]) {
      r.innerHTML = '<span style="color:color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink));font-weight:600;">Injected code ran.</span> In a real page it would run as the signed-in user.';
    } else {
      r.textContent = 'Nothing ran.';
    }
  };

  window.addEventListener('message', (e) => {
    if (e.data !== SIGNAL) return;
    const sink = Object.keys(frames).find((k) => frames[k].contentWindow === e.source);
    if (!sink) return;
    ran[sink] = true;
    settle(sink);
  });

  const render = () => {
    Object.keys(frames).forEach((sink) => {
      ran[sink] = false;
      results[sink].textContent = 'Rendering…';
      frames[sink].onload = () => setTimeout(() => settle(sink), 300);
      frames[sink].srcdoc = page(input.value, sink);
    });
  };

  host.querySelectorAll('[data-preset]').forEach((b) => b.addEventListener('click', () => {
    input.value = PRESETS[Number(b.dataset.preset)][1];
    render();
  }));
  host.querySelector('[data-render]').addEventListener('click', render);
}
