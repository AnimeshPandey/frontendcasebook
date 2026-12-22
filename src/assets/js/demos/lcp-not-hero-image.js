import { wireToggleDemo } from './_demo-utils.js';

const HEADLINE = '<h1>Summer sale, 40% off everything</h1>';
const LATE_MS = 1200;
const NAMES = { H1: 'the headline', IMG: 'the picture', P: 'the small text' };

const page = headline => `<!doctype html><html lang="en"><title>Mini page</title>
<style>body{margin:12px;font:14px/1.4 system-ui,sans-serif;background:#fff;color:#1a1a1a}p{margin:0 0 8px}h1{font-size:28px;line-height:1.15;margin:10px 0 0}img{display:block}</style>
<main><p>Offers</p><img src="/assets/casey/junior/blink.webp" alt="" width="72" height="72"><div id="slot">${headline}</div></main></html>`;

export function initDemo(root) {
  function setup(vp, late) {
    vp.innerHTML = `<div style="padding:14px 16px;">
<iframe title="A small page with a picture and a headline" tabindex="-1" style="display:block;width:100%;height:230px;border:1px solid var(--casebook-border);border-radius:6px;background:var(--white);"></iframe>
<p data-pick aria-live="polite" style="font-size:14px;margin:12px 0 4px;color:var(--casebook-ink);">Loading…</p>
<p data-list style="font-size:12px;margin:0 0 12px;color:var(--casebook-ink-muted);"></p>
<button type="button" data-again style="padding:5px 14px;background:var(--casebook-surface-2);border:1px solid var(--casebook-border);border-radius:6px;font-size:13px;cursor:pointer;min-height:44px;color:var(--casebook-ink);">Load it again</button>
</div>`;
    const frame = vp.querySelector('iframe');
    const pick = vp.querySelector('[data-pick]');
    const list = vp.querySelector('[data-list]');
    const ms = e => `${Math.round(e.startTime).toLocaleString('en')} ms`;
    let entries = [];

    function show() {
      const last = entries[entries.length - 1];
      pick.innerHTML = `LCP so far: <strong>${NAMES[last.element?.tagName] || 'an element'}</strong>, painted at <strong>${ms(last)}</strong>`;
      list.textContent = 'Candidates, in order: ' + entries.map(e => `${NAMES[e.element?.tagName] || 'element'} (${e.size.toLocaleString('en')} px², ${ms(e)})`).join(', ');
    }

    frame.addEventListener('load', () => {
      const win = frame.contentWindow;
      if (!win?.PerformanceObserver?.supportedEntryTypes?.includes('largest-contentful-paint')) {
        pick.textContent = "This browser doesn't report LCP, so there's nothing to measure here.";
        return;
      }
      entries = [];
      new win.PerformanceObserver(l => { entries.push(...l.getEntries()); show(); })
        .observe({ type: 'largest-contentful-paint', buffered: true });
      if (late) win.setTimeout(() => { win.document.getElementById('slot').innerHTML = HEADLINE; }, LATE_MS);
    });

    const load = () => { pick.textContent = 'Loading…'; list.textContent = ''; frame.srcdoc = page(late ? '' : HEADLINE); };
    vp.querySelector('[data-again]').addEventListener('click', load);
    // a frame painted off screen or mid-fade never reports LCP
    const seen = new IntersectionObserver(([e]) => { if (e.isIntersecting) { seen.disconnect(); setTimeout(load, 500); } }, { threshold: 0.6 });
    seen.observe(frame);
  }

  wireToggleDemo(root, {
    renderBroken: vp => setup(vp, true),
    renderFixed:  vp => setup(vp, false),
  });
}
