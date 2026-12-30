export function mount(root) {
  root.innerHTML = '<div class="button">Mute</div>';
  const button = root.querySelector('.button');
  let muted = false;
  button.addEventListener('click', () => {
    muted = !muted;
    button.textContent = muted ? 'Unmute' : 'Mute';
  });
}
