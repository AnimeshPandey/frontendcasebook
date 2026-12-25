import { get } from 'casebook/net';

const item = (plant) => Object.assign(document.createElement('li'), { textContent: plant.name });

export async function search(text, list) {
  if (!text) {
    list.replaceChildren();
    return;
  }
  const plants = await get(`/plants?q=${encodeURIComponent(text)}`);
  list.replaceChildren(...plants.map(item));
}
