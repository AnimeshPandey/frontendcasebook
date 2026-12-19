import { wireToggleDemo } from './_demo-utils.js';

const OK = 'var(--casebook-ok)';
const BAD = 'var(--casebook-critical)';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;font-weight:600;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const APPEARS = 2000;
const WATCH = 6000;

function setup(vp, mode) {
  const poll = mode === 'broken';
  vp.innerHTML = `
    <button type="button" data-run style="${BTN}">Load the page</button>
    <div data-sandbox style="margin-top:10px;min-height:44px;padding:8px;border:1px dashed var(--casebook-border);border-radius:8px;font-size:13px;color:var(--casebook-ink-faint);">The widget's script hasn't run yet.</div>
    <p data-out role="status" style="margin:8px 0 0;font-size:13px;line-height:1.6;color:var(--casebook-ink);min-height:4.8em;"></p>`;
  const sandbox = vp.querySelector('[data-sandbox]');
  const out = vp.querySelector('[data-out]');
  const btn = vp.querySelector('[data-run]');
  let stop = () => {};

  btn.addEventListener('click', () => {
    stop();
    btn.disabled = true;
    sandbox.textContent = "The widget's script hasn't run yet.";
    const t0 = performance.now();
    let checks = 0;
    let checksAfter = 0;
    let seenAt = null;
    let appearedAt = null;
    const found = () => sandbox.querySelector('.widget');
    const note = () => {
      if (found() && seenAt === null) seenAt = performance.now() - t0;
      if (found()) checksAfter += 1;
    };
    const show = (done) => {
      const lag = seenAt === null || appearedAt === null ? '' : ` Noticed ${Math.round(seenAt - appearedAt)} ms after it appeared.`;
      out.innerHTML = poll
        ? `<strong style="color:${BAD};">${checks} DOM checks</strong> in ${((performance.now() - t0) / 1000).toFixed(1)} s, ${checksAfter} of them after the widget was already there.${lag}${done ? ' On a real page the interval would still be running; the demo stops it here.' : ''}`
        : `<strong style="color:${OK};">${checks} ${checks === 1 ? 'callback' : 'callbacks'}</strong>, ${checks === 1 ? 'run when the widget was added' : 'each run by a real change in the watched box'}.${lag}${done || seenAt !== null ? ' The observer is disconnected.' : ''}`;
    };

    let timer;
    let observer;
    if (poll) {
      timer = setInterval(() => { checks += 1; note(); show(false); }, 100);
    } else {
      observer = new MutationObserver(() => {
        checks += 1;
        note();
        show(false);
        if (found()) observer.disconnect();
      });
      observer.observe(sandbox, { childList: true });
    }
    const inject = setTimeout(() => {
      sandbox.textContent = '';
      const w = document.createElement('div');
      w.className = 'widget';
      w.textContent = 'Chat with support';
      w.style.cssText = 'display:inline-block;padding:6px 10px;border-radius:16px;background:var(--casebook-surface-2);color:var(--casebook-ink);';
      sandbox.append(w);
      appearedAt = performance.now() - t0;
    }, APPEARS);
    const end = setTimeout(() => { stop(); show(true); }, WATCH);
    stop = () => {
      clearInterval(timer);
      clearTimeout(inject);
      clearTimeout(end);
      observer?.disconnect();
      btn.disabled = false;
    };
    show(false);
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
