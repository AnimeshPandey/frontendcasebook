import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const ROWS = 80;
const ROW_H = 44;
const TARGET = 47;
const FETCH_MS = 400;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">A small app in a box: ${ROWS} orders and a detail page. The list fetches its rows again on Back, which takes ${FETCH_MS} ms. ${fixed ? 'The router saves the scroll position in the history entry and restores it after the rows have rendered.' : 'The scroll position is restored as soon as the route changes, while the list is still a loading skeleton.'}</p>
    <button type="button" data-run style="${BTN}font-weight:600;margin-top:8px;">Scroll to order ${1000 + TARGET}, open it, press Back</button>
    <div style="margin-top:8px;border:1px solid var(--casebook-border);border-radius:8px;overflow:hidden;">
      <div style="display:flex;align-items:center;gap:8px;padding:6px 8px;border-bottom:1px solid var(--casebook-border);font-size:13px;">
        <button type="button" data-back aria-disabled="true" style="${BTN}">← Back</button>
        <code data-path style="overflow-wrap:anywhere;">/orders</code>
      </div>
      <div data-scroller tabindex="0" role="region" aria-label="Orders app" style="height:240px;overflow:auto;overscroll-behavior:contain;"></div>
    </div>
    <div data-out role="status" style="margin-top:8px;font-size:13px;line-height:1.6;"></div>`;
  const $ = (s) => vp.querySelector(s);
  const scroller = $('[data-scroller]');
  const back = $('[data-back]');
  const stack = [{ path: '/orders', scrollTop: 0 }];
  let ready = Promise.resolve();

  const skeleton = () => Array.from({ length: 3 }, () => `<div style="height:${ROW_H - 12}px;margin:6px 8px;border-radius:4px;background:var(--casebook-border);opacity:.5;"></div>`).join('');
  const rows = () => Array.from({ length: ROWS }, (_, i) => `<button type="button" data-order="${i + 1}" style="display:block;width:100%;height:${ROW_H}px;padding:0 12px;text-align:left;font:inherit;font-size:13px;background:none;color:inherit;border:0;border-bottom:1px solid var(--casebook-border);cursor:pointer;">Order #${1001 + i}</button>`).join('');

  function showList(restoreTo) {
    $('[data-path]').textContent = '/orders';
    scroller.innerHTML = skeleton();
    let early = null;
    if (restoreTo != null && !fixed) {
      scroller.scrollTop = restoreTo;
      early = { room: scroller.scrollHeight - scroller.clientHeight, top: Math.round(scroller.scrollTop) };
    }
    ready = wait(FETCH_MS).then(() => {
      scroller.innerHTML = rows();
      if (restoreTo != null && fixed) scroller.scrollTop = restoreTo;
      if (restoreTo != null) report(restoreTo, early);
    });
    return ready;
  }

  function open(n) {
    stack[stack.length - 1].scrollTop = Math.round(scroller.scrollTop);
    stack.push({ path: `/orders/${1000 + n}` });
    $('[data-path]').textContent = stack[stack.length - 1].path;
    scroller.innerHTML = `<div style="padding:12px;font-size:13px;"><h3 style="margin:0 0 6px;font-size:15px;">Order #${1000 + n}</h3><p style="margin:0;">Shipped, 2 items. Press Back to return to the list.</p></div>`;
    scroller.scrollTop = 0;
    back.setAttribute('aria-disabled', 'false');
  }

  function goBack() {
    if (stack.length < 2) return ready;
    stack.pop();
    back.setAttribute('aria-disabled', 'true');
    return showList(stack[0].scrollTop);
  }

  function report(saved, early) {
    const now = Math.round(scroller.scrollTop);
    const row = Math.floor(now / ROW_H) + 1001;
    $('[data-out]').innerHTML = Math.abs(now - saved) <= 1
      ? `<strong style="color:${OK};">Back at ${now.toLocaleString('en')} px, the same place.</strong> The list was ${saved.toLocaleString('en')} px down when the order opened, and the top visible row is order #${row} again.`
      : `<strong style="color:${BAD};">Back at ${now.toLocaleString('en')} px: the top of the list.</strong> The position saved was ${saved.toLocaleString('en')} px, but it was applied while the list was a loading skeleton with ${early.room} px of room to scroll, so the browser clamped it to ${early.top} px. When the rows arrived, nothing moved it back.`;
  }

  scroller.addEventListener('click', (e) => {
    const b = e.target.closest('[data-order]');
    if (b) open(Number(b.dataset.order));
  });
  back.addEventListener('click', goBack);
  $('[data-run]').addEventListener('click', async () => {
    if (stack.length > 1) await goBack();
    await ready;
    scroller.scrollTop = (TARGET - 1) * ROW_H - 2 * ROW_H;
    await wait(150);
    open(TARGET);
    await wait(350);
    await goBack();
  });
  showList();
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
