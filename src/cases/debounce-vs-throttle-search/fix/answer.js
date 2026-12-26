import { get } from 'casebook/net';

const item = (plant) => Object.assign(document.createElement('li'), { textContent: plant.name });
let controller;

async function run(text, list) {
  controller?.abort();
  controller = new AbortController();
  if (!text) return list.replaceChildren();
  try {
    const plants = await get(`/plants?q=${encodeURIComponent(text)}`, { signal: controller.signal });
    list.replaceChildren(...plants.map(item));
  } catch (e) {
    if (e.name !== 'AbortError') throw e;
  }
}

let timer;

export function search(text, list) {
  clearTimeout(timer);
  timer = setTimeout(() => run(text, list), 300);
}
