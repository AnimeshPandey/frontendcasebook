import { post } from 'casebook/net';

const confirm = document.querySelector('#confirm');
const left = document.querySelector('#left');

// Trusts the device's clock. Run the tests to see what a wrong clock does.
document.querySelector('#hold').addEventListener('click', async () => {
  const { expiresAt } = await post('/hold');
  confirm.disabled = false;
  setInterval(() => {
    left.textContent = Math.round((expiresAt - Date.now()) / 1000) + ' seconds left';
  }, 1000);
});

confirm.addEventListener('click', () => post('/hold/confirm'));
