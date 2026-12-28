export function mount(root, { limit = 3, duration = 1000 } = {}) {
  root.innerHTML = '<button type="button">Add download</button><div></div>';
  const [add, list] = root.children;
  const waiting = [];
  let running = 0;
  let count = 0;
  const start = () => {
    while (running < limit && waiting.length) {
      const { bar, fill } = waiting.shift();
      running++;
      let value = 0;
      const timer = setInterval(() => {
        value += 10;
        bar.setAttribute('aria-valuenow', value);
        fill.style.width = `${value}%`;
        if (value === 100) {
          clearInterval(timer);
          running--;
          start();
        }
      }, duration / 10);
    }
  };
  add.addEventListener('click', () => {
    const bar = list.appendChild(document.createElement('div'));
    bar.setAttribute('role', 'progressbar');
    bar.setAttribute('aria-label', `Download ${++count}`);
    bar.setAttribute('aria-valuemin', '0');
    bar.setAttribute('aria-valuemax', '100');
    bar.setAttribute('aria-valuenow', '0');
    bar.style.cssText = 'border:1px solid;height:12px;margin:4px 0';
    const fill = bar.appendChild(document.createElement('div'));
    fill.style.cssText = 'forced-color-adjust:none;background:CanvasText;height:100%;width:0';
    waiting.push({ bar, fill });
    start();
  });
}
