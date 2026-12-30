import { post } from 'casebook/net';

const box = document.querySelector('textarea');
const message = document.querySelector('[role="status"]');
const theirs = document.querySelector('#theirs');

let version = 1;
let stored = ''; // The text the server has.
let timer;
let saving = false;
let conflict = false;

async function save() {
  if (saving || conflict || box.value === stored) return;
  saving = true;
  const text = box.value;
  message.textContent = 'Saving.';
  try {
    ({ version } = await post('/note', { text, version }));
    stored = text;
  } catch (error) {
    if (error.status === 409) {
      conflict = true;
      version = error.body.version;
      theirs.querySelector('blockquote').textContent = error.body.text;
      theirs.hidden = false;
      message.textContent = 'Not saved: someone else changed this note.';
    } else message.textContent = 'Not saved. It will be tried again as you type.';
    saving = false;
    return;
  }
  saving = false;
  if (box.value === stored) message.textContent = 'Saved';
  else save();
}

box.addEventListener('input', () => {
  clearTimeout(timer);
  if (!conflict) message.textContent = 'Not saved yet.';
  timer = setTimeout(save, 600);
});

theirs.querySelector('button').addEventListener('click', () => {
  conflict = false;
  theirs.hidden = true;
  save();
});
