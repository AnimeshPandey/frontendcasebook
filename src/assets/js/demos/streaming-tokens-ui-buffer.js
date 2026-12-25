import { wireToggleDemo } from './_demo-utils.js';

const ANSWER = `To cancel a stale request, pass an **AbortSignal** to \`fetch\` and abort it when the input changes.

- Create one \`AbortController\` per request.
- Abort the previous one before starting the next.
- Ignore the \`AbortError\` it throws, since it is expected.

\`\`\`js
let controller;
async function search(q) {
  controller?.abort();
  controller = new AbortController();
  const res = await fetch('/search?q=' + encodeURIComponent(q), { signal: controller.signal });
  return res.json();
}
\`\`\`

The server may still finish the work, so make writes idempotent. Aborting only stops the browser from waiting for the answer, and keeps an old response from replacing a newer one on screen.

- Use a \`key\` or a request id when you cannot abort.
- Show the loading state from the latest request only.`;

const TOKENS = ANSWER.match(/\s*\S+/g);
const BURST = 6;
const GAP_MS = 80;

const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inline = (t) => esc(t).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');

function toHtml(md) {
  return md.split(/\n{2,}/).map((b) => {
    if (b.startsWith('```')) return `<pre class="dk-m-b8 dk-p-8 dk-bg-surface dk-r-4 dk-overflow-auto dk-fs-11"><code>${esc(b.replace(/^```\w*\n?/, '').replace(/```$/, ''))}</code></pre>`;
    if (b.startsWith('- ')) return `<ul class="dk-m-b8 dk-pl-18">${b.split('\n').map((l) => `<li>${inline(l.replace(/^- /, ''))}</li>`).join('')}</ul>`;
    return `<p class="dk-m-b8">${inline(b)}</p>`;
  }).join('');
}

export function initDemo(root) {
  function setup(vp, perFrame) {
    let running = false;
    vp.innerHTML = `<div class="dk-p-14-16">
<div class="dk-h-180 dk-overflow-auto dk-p-10 dk-bg-surface-2 dk-border dk-r-6 dk-fs-13 dk-lh-15 dk-ink dk-break dk-mb-10" data-out tabindex="0" role="region" aria-label="Streamed answer"></div>
<div class="dk-flex dk-wrap dk-gap-8-12 dk-items-center">
  <button class="dk-btn dk-btn--primary" type="button" data-run>Stream answer</button>
  <span class="dk-fs-12 dk-faint dk-tabular" data-stats>Renders: 0 · Frames painted: 0 · Render time: 0.0 ms</span>
</div>
<p class="dk-m-t8 dk-fs-12 dk-ink" data-done aria-live="polite"></p>
</div>`;

    const out = vp.querySelector('[data-out]');
    const stats = vp.querySelector('[data-stats]');
    const done = vp.querySelector('[data-done]');
    const btn = vp.querySelector('[data-run]');

    btn.addEventListener('click', () => {
      if (running) return;
      running = true;
      btn.disabled = true;
      done.textContent = '';
      let text = '';
      let pending = '';
      let i = 0;
      let renders = 0;
      let painted = 0;
      let ms = 0;
      let shown = '';
      let frame = 0;

      const show = () => { stats.textContent = `Renders: ${renders} · Frames painted: ${painted} · Render time: ${ms.toFixed(1)} ms`; };
      const render = () => {
        const t0 = performance.now();
        out.innerHTML = toHtml(text);
        ms += performance.now() - t0;
        renders++;
      };
      const flush = () => { frame = 0; text += pending; pending = ''; render(); };

      const watch = () => {
        if (text !== shown) { shown = text; painted++; show(); out.scrollTop = out.scrollHeight; }
        if (running) requestAnimationFrame(watch);
      };
      requestAnimationFrame(watch);

      const iv = setInterval(() => {
        const burst = TOKENS.slice(i, i + BURST);
        i += burst.length;
        for (const tok of burst) {
          if (perFrame) {
            pending += tok;
            if (!frame) frame = requestAnimationFrame(flush);
          } else {
            text += tok;
            render();
          }
        }
        if (i >= TOKENS.length) {
          clearInterval(iv);
          if (perFrame && pending) { cancelAnimationFrame(frame); flush(); }
          requestAnimationFrame(() => {
            if (text !== shown) { shown = text; painted++; }
            running = false;
            btn.disabled = false;
            show();
            done.textContent = `Done: ${renders} renders for ${painted} painted frames, ${ms.toFixed(1)} ms spent rendering.`;
          });
        }
      }, GAP_MS);
    });
  }

  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, false),
    renderFixed: (vp) => setup(vp, true),
  });
}
