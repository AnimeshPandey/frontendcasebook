const FOLD = [{ transform: 'rotateX(0)' }, { transform: 'rotateX(90deg)' }];

export function show(el, next) {
  if (el.dataset.now === next) return;
  el.dataset.now = next;
  const fold = el.animate(FOLD, { duration: 300 });
  fold.finished.then(() => { el.textContent = next; }, () => {});
}
