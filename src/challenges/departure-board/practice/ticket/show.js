const FOLD = [{ transform: 'rotateX(0)' }, { transform: 'rotateX(90deg)' }];

export function show(el, next) {
  if (el.dataset.now === next) return;
  el.dataset.now = next;
  // 3.
  // 4.
  // 5.
}

export function showTicket(sign, number) {
  const digits = String(number).padStart(sign.children.length, '0');
  [...digits].forEach((d, i) => show(sign.children[i], d));
}
