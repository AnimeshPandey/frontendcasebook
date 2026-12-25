import { get } from 'casebook/net';

const item = (plant) => Object.assign(document.createElement('li'), { textContent: plant.name });
let controller;

export async function search(text, list) {
  controller?.abort();
  controller = new AbortController();
  const { signal } = controller;
  if (!text) {
    list.replaceChildren();
    return;
  }
  try {
    const plants = await get(`/plants?q=${encodeURIComponent(text)}`, { signal });
    list.replaceChildren(...plants.map(item));
  } catch (e) {
    if (e.name !== 'AbortError') throw e;
  }
}
