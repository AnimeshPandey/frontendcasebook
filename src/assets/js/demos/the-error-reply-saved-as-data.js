import { wireToggleDemo } from './_demo-utils.js';
import { btn } from './kit/kit.js';

// A stand-in server. These are real Response objects; nothing leaves the page.
export function request(id) {
  const found = id === 7;
  const body = found ? { name: 'Asha Rao' } : { message: 'No such customer' };
  return Promise.resolve(new Response(JSON.stringify(body), { status: found ? 200 : 404 }));
}

export async function loadName(id, check) {
  const response = await request(id);
  if (check && !response.ok) throw new Error(`The server answered ${response.status}.`);
  const data = await response.json();
  return String(data.name);
}

export function initDemo(root) {
  const draw = (vp, fixed) => {
    vp.innerHTML = `
      <p class="dk-m-0 dk-fs-13">Open a customer (a stand-in server answers)</p>
      <div class="dk-flex dk-wrap dk-gap-8 dk-mt-8">${btn('Customer 7', 'data-id="7"')}${btn('A deleted customer', 'data-id="8"')}</div>
      <p class="dk-mt-8 dk-fs-13 dk-lh-15" role="status" data-out></p>`;
    const out = vp.querySelector('[data-out]');
    for (const button of vp.querySelectorAll('[data-id]')) {
      button.addEventListener('click', async () => {
        try {
          const name = await loadName(Number(button.dataset.id), fixed);
          out.innerHTML = `Saved to the order: <strong class="${name === 'undefined' ? 'dk-bad' : 'dk-ok'}">${name}</strong>`;
        } catch (error) {
          out.innerHTML = `<strong>Nothing saved.</strong> ${error.message}`;
        }
      });
    }
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
