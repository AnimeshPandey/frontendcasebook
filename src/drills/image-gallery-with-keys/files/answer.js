export function mount(root, images) {
  root.innerHTML = '<img width="120" height="80"><p role="status"></p><button type="button">Previous</button> <button type="button">Next</button><div></div>';
  const [big, status, previous, next, thumbs] = root.children;
  let current = 0;
  const buttons = images.map((image, i) => {
    const button = thumbs.appendChild(document.createElement('button'));
    button.type = 'button';
    button.textContent = i + 1;
    button.setAttribute('aria-label', `Show ${image.alt}`);
    button.addEventListener('click', () => show(i));
    return button;
  });
  const show = (index) => {
    current = (index + images.length) % images.length;
    big.src = images[current].src;
    big.alt = images[current].alt;
    status.textContent = `${current + 1} of ${images.length}`;
    buttons.forEach((button, i) => (i === current ? button.setAttribute('aria-current', 'true') : button.removeAttribute('aria-current')));
  };
  previous.addEventListener('click', () => show(current - 1));
  next.addEventListener('click', () => show(current + 1));
  root.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') show(current - 1);
    if (event.key === 'ArrowRight') show(current + 1);
  });
  show(0);
}
