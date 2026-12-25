export function isClipped(el) {
  if (el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight) return true;
  // scroll sizes are whole pixels, so overflow under half a pixel needs a measure
  const cs = el.ownerDocument.defaultView.getComputedStyle(el);
  const range = el.ownerDocument.createRange();
  range.selectNodeContents(el);
  const px = (k) => parseFloat(cs[k]) || 0;
  const inner = el.getBoundingClientRect().width - px('paddingLeft') - px('paddingRight') - px('borderLeftWidth') - px('borderRightWidth');
  return (range.getBoundingClientRect?.().width ?? 0) > inner + 0.01;
}

export function watchClipped(el, onChange) {
  let last;
  let live = true;
  const update = () => {
    if (!live) return;
    const now = isClipped(el);
    if (now !== last) onChange((last = now));
  };
  const resize = new ResizeObserver(update);
  const text = new MutationObserver(update);
  resize.observe(el);
  text.observe(el, { childList: true, characterData: true, subtree: true });
  el.ownerDocument.fonts?.ready.then(update);
  update();
  return () => {
    live = false;
    resize.disconnect();
    text.disconnect();
  };
}

export const opensOnFocus = (el) => el.matches(':focus-visible');
