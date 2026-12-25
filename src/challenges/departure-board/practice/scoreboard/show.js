const FOLD = [{ transform: 'rotateX(0)' }, { transform: 'rotateX(90deg)' }];

export function show(el, next) {
  if (el.dataset.now === next) return;                           // 1
  el.dataset.now = next;                                         // 2
  for (const a of el.getAnimations()) a.cancel();                // 3
  const fold = el.animate(FOLD, { duration: 300 });              // 4
  fold.finished.then(() => { el.textContent = next; }, () => {}); // 5
}
