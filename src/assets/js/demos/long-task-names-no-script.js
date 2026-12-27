import { wireToggleDemo } from './_demo-utils.js';
import { btn } from './kit/kit.js';

const busy = (ms) => { const end = performance.now() + ms; while (performance.now() < end); };

export function initDemo(root) {
  let observer = null;
  const draw = (vp, fixed) => {
    if (observer) observer.disconnect();
    const type = fixed ? 'long-animation-frame' : 'longtask';
    vp.innerHTML = `
      <p class="dk-m-0 dk-fs-13 dk-lh-15">One click runs two listeners, <code>sendAnalytics</code> and <code>repaintBasket</code>. Together they hold the page for about 150&nbsp;ms. The recorder listens for <code class="dk-break-all">${type}</code> entries.</p>
      <div class="dk-mt-8">${btn('Add to basket', 'data-add', true)}</div>
      <p class="dk-mt-10 dk-fs-13 dk-lh-15" data-count></p>
      <div class="dk-fs-13 dk-lh-15" role="status" data-out></div>`;
    const out = vp.querySelector('[data-out]');
    const button = vp.querySelector('button[data-add]');
    const line = (text) => { const p = document.createElement('p'); p.textContent = text; out.append(p); };
    let items = 0;
    // Written as methods: the site's minifier drops the name of a function
    // expression, and the entry would report no name at all.
    const listeners = {
      sendAnalytics() { busy(80); },
      repaintBasket() {
        busy(70);
        items += 1;
        vp.querySelector('[data-count]').textContent = `In the basket: ${items}`;
      },
    };
    button.addEventListener('click', listeners.sendAnalytics);
    button.addEventListener('click', listeners.repaintBasket);
    if (!window.PerformanceObserver || !PerformanceObserver.supportedEntryTypes.includes(type)) {
      line(`This browser has no ${type} entries. Open the demo in Chrome or Edge to see them.`);
      return;
    }
    let clickedAt = Infinity;
    // Capture runs before both listeners, so the time is taken before the work.
    button.addEventListener('click', (event) => { clickedAt = event.timeStamp; out.textContent = ''; }, true);
    observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.startTime + entry.duration < clickedAt) continue;
        clickedAt = Infinity;
        if (fixed) {
          line(`Frame: ${Math.round(entry.duration)} ms, blocking ${Math.round(entry.blockingDuration)} ms.`);
          for (const s of entry.scripts) line(`${s.sourceFunctionName || '(no name)'}: ${Math.round(s.duration)} ms, called by ${s.invoker}`);
        } else {
          line(`Long task: ${Math.round(entry.duration)} ms. Name: "${entry.name}". Container: ${entry.attribution[0]?.containerType ?? 'unknown'}.`);
          line('No script. No function.');
        }
        break;
      }
    });
    observer.observe({ type });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
