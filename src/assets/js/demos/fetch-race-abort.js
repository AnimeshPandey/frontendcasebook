import { wireToggleDemo } from './_demo-utils.js';

const RESULTS = {
  re:     ['react','redux','reflect-metadata','rehype'],
  reac:   ['react','react-dom','react-router','react-query'],
  react:  ['react','react-dom','react-router-dom','react-hook-form','react-testing-library'],
};
const DELAYS = { re: 1800, reac: 1200, react: 500 };

function fakeSearch(q, signal) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve(RESULTS[q]), DELAYS[q]);
    signal?.addEventListener('abort', () => { clearTimeout(timer); reject(signal.reason); }, { once: true });
  });
}

function resultList(query, reqId, stale) {
  const items = RESULTS[query];
  const note = stale ? ` <span class="dk-bad dk-fs-12">(stale: request #${reqId})</span>` : '';
  return `<p class="dk-fs-12 dk-faint dk-m-b6">Results for "${query}", ${items.length} found${note}</p>
${items.map(i => `<div class="dk-p-5-8 dk-r-4 dk-fs-12 dk-bg-surface-2 dk-border dk-mb-4">${i}</div>`).join('')}`;
}

export function initDemo(root) {
  function setup(vp, useAbort) {
    let latest = 0;
    let controller = null;
    const log = [];
    const btn = 'padding:5px 14px;background:var(--casebook-surface-2);border:1px solid var(--casebook-border);border-radius:6px;font-size:13px;cursor:pointer;min-height:44px;color:var(--casebook-ink);';

    vp.innerHTML = `<div class="dk-p-14-16">
<p class="dk-fs-12 dk-faint dk-m-b10">Short searches are the slow ones here: "re" takes 1.8 s, "react" takes 0.5 s. The network is faked with a timer.</p>
<div class="dk-flex dk-gap-8 dk-wrap dk-mb-12">
  <button class="dk-btn" type="button" data-run>Type "react" quickly</button>
  ${Object.keys(RESULTS).map(q => `<button type="button" class="cbk-srch dk-btn" data-q="${q}">"${q}"</button>`).join('')}
</div>
<div class="dk-min-h-190" id="cbk-sr-results" aria-live="polite"></div>
<div class="dk-mt-8 dk-fs-12 dk-lh-16 dk-muted" id="cbk-sr-log"></div>
</div>`;

    const results = vp.querySelector('#cbk-sr-results');
    const logEl = vp.querySelector('#cbk-sr-log');
    const note = (id, text) => {
      log[id] = `#${id}: ${text}`;
      logEl.innerHTML = log.filter(Boolean).slice(-3).join('<br>');
    };

    async function search(q) {
      const id = ++latest;
      if (useAbort) { controller?.abort(); controller = new AbortController(); }
      const signal = useAbort ? controller.signal : undefined;
      note(id, `"${q}" sent`);
      try {
        await fakeSearch(q, signal);
        const stale = id !== latest;
        note(id, `"${q}" arrived${stale ? ' late and replaced newer results' : ''}`);
        results.innerHTML = resultList(q, id, stale);
      } catch (err) {
        if (err.name !== 'AbortError') throw err;
        note(id, `"${q}" aborted`);
      }
    }

    vp.querySelectorAll('.cbk-srch').forEach(b => b.addEventListener('click', () => search(b.dataset.q)));
    vp.querySelector('[data-run]').addEventListener('click', () => {
      Object.keys(RESULTS).forEach((q, i) => setTimeout(() => vp.contains(results) && search(q), i * 150));
    });
  }

  wireToggleDemo(root, {
    renderBroken: vp => setup(vp, false),
    renderFixed:  vp => setup(vp, true),
  });
}
