export function mount(root) {
  root.innerHTML = '<button type="button" aria-pressed="false">Mute</button>';
  const button = root.querySelector('button');
  button.addEventListener('click', () => {
    const on = button.getAttribute('aria-pressed') !== 'true';
    button.setAttribute('aria-pressed', String(on)); // the state changes, the name does not
  });
}
