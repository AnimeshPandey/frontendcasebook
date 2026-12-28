export function mount(root, times = { red: 3000, green: 2000, yellow: 1000 }) {
  const order = ['red', 'green', 'yellow'];
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  root.replaceChildren(status);
  let timer;
  const show = (i) => {
    const colour = order[i];
    status.textContent = colour[0].toUpperCase() + colour.slice(1);
    status.style.borderLeft = `1em solid ${colour}`;
    timer = setTimeout(() => show((i + 1) % order.length), times[colour]);
  };
  show(0);
  return () => clearTimeout(timer);
}
