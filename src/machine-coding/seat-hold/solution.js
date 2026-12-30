import { post } from 'casebook/net';

const hold = document.querySelector('#hold');
const confirm = document.querySelector('#confirm');
const left = document.querySelector('#left');
const message = document.querySelector('[role="status"]');

let timer;

function end(words) {
  clearInterval(timer);
  confirm.disabled = true;
  left.textContent = '';
  message.textContent = words;
}

hold.addEventListener('click', async () => {
  hold.disabled = true;
  // Counting from when we asked errs on the side of less time.
  const date = Date.now();
  const uptime = performance.now();
  const { now, expiresAt } = await post('/hold');
  // How long the hold lasts is the difference of two server times.
  const lasts = expiresAt - now;
  confirm.disabled = false;
  const tick = () => {
    // The date moves during sleep and can be corrected. performance.now() is the other way round.
    const passed = Math.max(Date.now() - date, performance.now() - uptime);
    const seconds = Math.ceil((lasts - passed) / 1000);
    if (seconds <= 0) end('Your hold has expired.');
    else left.textContent = seconds + ' seconds left';
  };
  clearInterval(timer);
  timer = setInterval(tick, 250);
  tick();
});

confirm.addEventListener('click', async () => {
  confirm.disabled = true;
  try {
    await post('/hold/confirm');
    end('The seat is yours.');
  } catch (error) {
    if (error.status === 409) end('The hold had already expired.');
    else {
      confirm.disabled = false;
      message.textContent = 'That did not go through. Try again.';
    }
  }
});
