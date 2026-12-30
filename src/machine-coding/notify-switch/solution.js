import { post } from 'casebook/net';

const button = document.querySelector('[role="switch"]');
const message = document.querySelector('[role="status"]');

let wanted = false; // What the person last asked for.
let saved = false; // What the server last confirmed.
let saving = false;

const show = () => button.setAttribute('aria-checked', String(wanted));

async function save() {
  if (saving) return; // The loop below picks up the newest wish when the current save ends.
  saving = true;
  while (wanted !== saved) {
    const sending = wanted;
    try {
      await post('/notify', { on: sending });
      saved = sending;
    } catch {
      wanted = saved;
      show();
      message.textContent = 'Not saved. The setting is as it was.';
    }
  }
  saving = false;
}

button.addEventListener('click', () => {
  wanted = !wanted;
  message.textContent = '';
  show();
  save();
});
