const FOLD = [{ transform: 'rotateX(0)' }, { transform: 'rotateX(90deg)' }];

export function show(el, next) {
  if (el.dataset.now === next) return;
  el.dataset.now = next;
  for (const a of el.getAnimations()) a.cancel();
  const fold = el.animate(FOLD, { duration: 300 });
  // 5. Put the new floor on the sign. When, and what if this fold is cancelled?
}
