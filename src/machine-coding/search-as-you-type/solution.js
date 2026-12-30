import { get } from 'casebook/net';

const box = document.querySelector('input');
const list = document.querySelector('ul');
const message = document.querySelector('[role="status"]');

let timer;
let current; // The controller of the newest search.

const show = (people) => list.replaceChildren(...people.map((name) => Object.assign(document.createElement('li'), { textContent: name })));

async function search(q) {
  const mine = (current = new AbortController());
  message.textContent = 'Searching.';
  try {
    const { people } = await get('/people?q=' + encodeURIComponent(q), { signal: mine.signal });
    if (mine !== current) return;
    show(people);
    message.textContent = people.length ? `${people.length} found.` : `Nobody matches ${q}.`;
  } catch {
    if (mine !== current || mine.signal.aborted) return;
    show([]);
    message.textContent = 'The search failed. Type again to retry.';
  }
}

box.addEventListener('input', () => {
  clearTimeout(timer);
  // Whatever is on its way is for older text now.
  current?.abort();
  current = null;
  const q = box.value.trim();
  if (!q) {
    show([]);
    message.textContent = '';
    return;
  }
  timer = setTimeout(search, 300, q);
});
