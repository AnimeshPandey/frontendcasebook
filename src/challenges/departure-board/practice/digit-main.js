import * as sign from './show.js';

window.sign = sign;
const el = document.querySelector('[data-now]');
document.querySelector('[data-next]').addEventListener('click', () => sign.show(el, String((Number(el.dataset.now) + 1) % 10)));
