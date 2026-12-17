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
  const note = stale ? ` <span style="color:var(--casebook-critical);font-size:12px;">(stale: request #${reqId})</span>` : '';
  return `<p style="font-size:12px;color:var(--casebook-ink-faint);margin:0 0 6px;">Results for "${query}", ${items.length} found${note}</p>
${items.map(i => `<div style="padding:5px 8px;border-radius:4px;font-size:12px;background:var(--casebook-surface-2);border:1px solid var(--casebook-border);margin-bottom:4px;">${i}</div>`).join('')}`;
}

export function initDemo(root) {
  function setup(vp, useAbort) {
    let latest = 0;
    let controller = null;
    const log = [];
    const btn = 'padding:5px 14px;background:var(--casebook-surface-2);border:1px solid var(--casebook-border);border-radius:6px;font-size:13px;cursor:pointer;min-height:44px;color:var(--casebook-ink);';

    vp.innerHTML = `<div style="padding:14px 16px;">
<p style="font-size:12px;color:var(--casebook-ink-faint);margin:0 0 10px;">Short searches are the slow ones here: "re" takes 1.8 s, "react" takes 0.5 s. The network is faked with a timer.</p>
<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
  <button type="button" data-run style="${btn}font-weight:600;">Type "react" quickly</button>
  ${Object.keys(RESULTS).map(q => `<button type="button" class="cbk-srch" data-q="${q}" style="${btn}">"${q}"</button>`).join('')}
</div>
<div id="cbk-sr-results" aria-live="polite" style="min-height:190px;"></div>
<div id="cbk-sr-log" style="margin-top:8px;font-size:12px;line-height:1.6;color:var(--casebook-ink-muted);"></div>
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
