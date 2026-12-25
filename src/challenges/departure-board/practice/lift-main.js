import * as sign from './show.js';

window.sign = sign;
const el = document.querySelector('[data-now]');
let floor = 3;
let moving;
for (const button of document.querySelectorAll('[data-go]')) {
  button.addEventListener('click', () => {
    clearInterval(moving);
    const to = Number(button.dataset.go);
    moving = setInterval(() => {
      if (floor === to) {
        clearInterval(moving);
        return;
      }
      floor += floor < to ? 1 : -1;
      sign.show(el, String(floor));
    }, 200);
  });
}
