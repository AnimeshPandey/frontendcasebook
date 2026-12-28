let ids = 0;

export function attach(button, text) {
  const wrap = document.createElement('span');
  button.replaceWith(wrap);
  const tip = document.createElement('span');
  tip.id = `tip-${++ids}`;
  tip.setAttribute('role', 'tooltip');
  tip.textContent = text;
  tip.hidden = true;
  wrap.append(button, tip);
  button.setAttribute('aria-describedby', [button.getAttribute('aria-describedby'), tip.id].filter(Boolean).join(' '));
  let timer;
  const show = () => {
    clearTimeout(timer);
    tip.hidden = false;
  };
  const hide = () => {
    clearTimeout(timer);
    tip.hidden = true;
  };
  button.addEventListener('focus', show);
  button.addEventListener('blur', hide);
  wrap.addEventListener('pointerenter', show);
  wrap.addEventListener('pointerleave', () => {
    if (button.ownerDocument.activeElement !== button) timer = setTimeout(hide, 100);
  });
  button.ownerDocument.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') hide();
  });
}
