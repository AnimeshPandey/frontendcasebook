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
    if (b.startsWith('```')) return `<pre style="margin:0 0 8px;padding:8px;background:var(--casebook-surface);border-radius:4px;overflow:auto;font-size:11px;"><code>${esc(b.replace(/^```\w*\n?/, '').replace(/```$/, ''))}</code></pre>`;
    if (b.startsWith('- ')) return `<ul style="margin:0 0 8px;padding-left:18px;">${b.split('\n').map((l) => `<li>${inline(l.replace(/^- /, ''))}</li>`).join('')}</ul>`;
    return `<p style="margin:0 0 8px;">${inline(b)}</p>`;
  }).join('');
}

export function initDemo(root) {
  function setup(vp, perFrame) {
    let running = false;
    vp.innerHTML = `<div style="padding:14px 16px;">
<div data-out tabindex="0" role="region" aria-label="Streamed answer" style="height:180px;overflow:auto;padding:10px;background:var(--casebook-surface-2);border:1px solid var(--casebook-border);border-radius:6px;font-size:13px;line-height:1.5;color:var(--casebook-ink);overflow-wrap:anywhere;margin-bottom:10px;"></div>
<div style="display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;">
  <button type="button" data-run style="padding:6px 14px;background:var(--casebook-accent);color:var(--casebook-accent-contrast);border:none;border-radius:6px;font-size:12px;cursor:pointer;min-height:36px;">Stream answer</button>
  <span data-stats style="font-size:12px;color:var(--casebook-ink-faint);font-variant-numeric:tabular-nums;">Renders: 0 · Frames painted: 0 · Render time: 0.0 ms</span>
</div>
<p data-done aria-live="polite" style="margin:8px 0 0;font-size:12px;color:var(--casebook-ink);"></p>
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
