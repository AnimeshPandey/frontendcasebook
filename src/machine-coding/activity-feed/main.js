import { get } from 'casebook/net';

const list = document.querySelector('ul');
const button = document.querySelector('button');
const message = document.querySelector('[role="status"]');

// This works on a good day. Run the tests to find the bad ones.
let next = '';

async function load() {
  const page = await get(next ? `/events?after=${next}` : '/events');
  for (const item of page.items) list.append(Object.assign(document.createElement('li'), { textContent: item.text }));
  next = page.next;
}

button.addEventListener('click', load);
load();
