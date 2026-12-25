import { wireToggleDemo } from './_demo-utils.js';

const OK = 'var(--casebook-ok)';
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
    <button class="dk-btn" type="button" data-load>Load the page</button>
    <div class="dk-mt-8 dk-h-230 dk-overflow-auto dk-border dk-r-8 dk-p-6 dk-fs-12-5" data-page>
      ${PARTS.map(([name, , role]) => role === 'pricing'
        ? `<div class="dk-border-dashed dk-r-6 dk-p-6 dk-mb-4" data-part>Pricing: <strong data-price>£12 a month</strong> <button type="button" data-yearly style="${BTN}min-height:32px;margin-inline-start:6px;">Switch to yearly</button></div>`
        : role === 'newsletter'
          ? `<div class="dk-border-dashed dk-r-6 dk-p-6 dk-mb-4" data-part data-news>Newsletter <input class="dk-font-inherit dk-fs-12 dk-p-4 dk-border dk-r-4" aria-label="Email" placeholder="you@example.com"></div>`
          : `<div class="dk-border-dashed dk-r-6 dk-p-6 dk-mb-4" data-part>${name}</div>`).join('')}
    </div>
    <div class="dk-mt-6 dk-fs-13 dk-lh-16 dk-ink" data-out role="status"></div>`;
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
      $('[data-out]').innerHTML = `The toggle answered <strong class="${delay > 200 ? 'dk-bad' : 'dk-ok'}">${delay} ms</strong> after your tap.`;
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
        $('[data-out]').innerHTML = `Hydrated all ${PARTS.length} components: <strong class="dk-bad">${report.kb} KB of JavaScript</strong> in one ${Math.round(report.longest)} ms task. The pricing toggle worked ${Math.round(performance.now() - t0)} ms after load. Tap it during a reload to feel the wait.`;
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
      $('[data-out]').innerHTML = `Only the pricing island hydrated: <strong class="dk-ok">${report.kb} KB</strong> in a ${Math.round(report.longest)} ms task. The rest is plain HTML. The newsletter form hydrates when you scroll to it.`;
      const news = $('[data-news]');
      const io = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        const kb = PARTS.find((p) => p[2] === 'newsletter')[1];
        block(kb * MS_PER_KB);
        report.kb += kb;
        mark(news, true);
        $('[data-out]').innerHTML = `The newsletter island hydrated as it scrolled into view. <strong class="dk-ok">${report.kb} KB in total</strong>, out of the ${PARTS.reduce((a, p) => a + p[1], 0)} KB a full hydration would send.`;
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
