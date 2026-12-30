import { get } from 'casebook/net';

const list = document.querySelector('ul');
const button = document.querySelector('button');
const message = document.querySelector('[role="status"]');

const seen = new Set();
let next = '';
let loading = false;

async function load() {
  if (loading || next === null) return;
  loading = true;
  button.disabled = true;
  message.textContent = 'Loading.';
  try {
    const page = await get(next ? `/events?after=${next}` : '/events');
    const fresh = page.items.filter((item) => !seen.has(item.id));
    for (const item of fresh) {
      seen.add(item.id);
      list.append(Object.assign(document.createElement('li'), { textContent: item.text }));
    }
    next = page.next;
    message.textContent = next === null ? 'That is everything.' : '';
  } catch {
    message.textContent = 'Could not load. Press the button to try again.';
  }
  loading = false;
  button.disabled = next === null;
}

button.addEventListener('click', load);
load();
