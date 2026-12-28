export function toggle(root, render, initial = false) {
  let on = initial;
  const draw = () => {
    const focused = root.contains(document.activeElement) ? document.activeElement.id : '';
    root.replaceChildren(render({ on, flip }));
    if (focused) root.querySelector(`#${CSS.escape(focused)}`)?.focus();
  };
  const flip = () => {
    on = !on;
    draw();
  };
  draw();
  return { isOn: () => on };
}
