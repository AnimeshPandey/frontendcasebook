import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const PARTS = [
  ['Header', 9], ['Hero', 14], ['Logo wall', 6], ['Feature: Sync', 8], ['Feature: Share', 8], ['Feature: Search', 8],
  ['Testimonials', 11], ['Pricing', 7, 'pricing'], ['FAQ', 10], ['Newsletter', 6, 'newsletter'], ['Footer', 7], ['Cookie notice', 5],
];
const MS_PER_KB = 2.5;
const block = (ms) => { const end = performance.now() + ms; while (performance.now() < end) { /* hydration work */ } };

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <button type="button" data-load style="${BTN}font-weight:600;">Load the page</button>
    <div data-page style="margin-top:8px;height:230px;overflow:auto;border:1px solid var(--casebook-border);border-radius:8px;padding:6px;font-size:12.5px;">
      ${PARTS.map(([name, , role]) => role === 'pricing'
        ? `<div data-part style="border:1px dashed var(--casebook-border);border-radius:6px;padding:6px;margin-bottom:4px;">Pricing: <strong data-price>£12 a month</strong> <button type="button" data-yearly style="${BTN}min-height:32px;margin-inline-start:6px;">Switch to yearly</button></div>`
        : role === 'newsletter'
          ? `<div data-part data-news style="border:1px dashed var(--casebook-border);border-radius:6px;padding:6px;margin-bottom:4px;">Newsletter <input aria-label="Email" placeholder="you@example.com" style="font:inherit;font-size:12px;padding:4px;border:1px solid var(--casebook-border);border-radius:4px;"></div>`
          : `<div data-part style="border:1px dashed var(--casebook-border);border-radius:6px;padding:6px;margin-bottom:4px;">${name}</div>`).join('')}
    </div>
    <div data-out role="status" style="margin-top:6px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></div>`;
  const $ = (s) => vp.querySelector(s);
  const parts = [...vp.querySelectorAll('[data-part]')];
  let yearly = false;
  let ready = false;
  const report = { kb: 0, longest: 0 };

  const hydrateYearly = () => {
    $('[data-yearly]').addEventListener('click', (e) => {
      const delay = Math.round(performance.now() - e.timeStamp);
      yearly = !yearly;
      $('[data-price]').textContent = yearly ? '£120 a year' : '£12 a month';
      $('[data-out]').innerHTML = `The toggle answered <strong style="color:${delay > 200 ? BAD : OK};">${delay} ms</strong> after your tap.`;
    });
  };
  const mark = (el, on) => { el.style.borderStyle = 'solid'; el.style.borderColor = on ? OK : 'var(--casebook-border)'; };

  $('[data-load]').addEventListener('click', () => {
    if (ready) return;
    ready = true;
    const t0 = performance.now();
    if (!fixed) {
      setTimeout(() => {
        const start = performance.now();
        PARTS.forEach(([, kb, role], i) => { block(kb * MS_PER_KB); report.kb += kb; mark(parts[i], true); if (role === 'pricing') hydrateYearly(); });
        report.longest = performance.now() - start;
        $('[data-out]').innerHTML = `Hydrated all ${PARTS.length} components: <strong style="color:${BAD};">${report.kb} KB of JavaScript</strong> in one ${Math.round(report.longest)} ms task. The pricing toggle worked ${Math.round(performance.now() - t0)} ms after load. Tap it during a reload to feel the wait.`;
      }, 0);
      return;
    }
    setTimeout(() => {
      const pricing = PARTS.find((p) => p[2] === 'pricing');
      const start = performance.now();
      block(pricing[1] * MS_PER_KB);
      report.kb += pricing[1];
      report.longest = performance.now() - start;
      mark(parts[PARTS.indexOf(pricing)], true);
      hydrateYearly();
      $('[data-out]').innerHTML = `Only the pricing island hydrated: <strong style="color:${OK};">${report.kb} KB</strong> in a ${Math.round(report.longest)} ms task. The rest is plain HTML. The newsletter form hydrates when you scroll to it.`;
      const news = $('[data-news]');
      const io = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        const kb = PARTS.find((p) => p[2] === 'newsletter')[1];
        block(kb * MS_PER_KB);
        report.kb += kb;
        mark(news, true);
        $('[data-out]').innerHTML = `The newsletter island hydrated as it scrolled into view. <strong style="color:${OK};">${report.kb} KB in total</strong>, out of the ${PARTS.reduce((a, p) => a + p[1], 0)} KB a full hydration would send.`;
      }, { root: $('[data-page]') });
      io.observe(news);
    }, 0);
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
