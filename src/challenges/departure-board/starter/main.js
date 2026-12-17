import { first, onUpdate } from './station.js';

const body = document.querySelector('#board tbody');

function draw(trains) {
  body.innerHTML = trains
    .map((t) => `<tr><td>${t.time}</td><td>${t.to}</td><td>${t.platform}</td><td>${t.status}</td></tr>`)
    .join('');
}

draw(first);
onUpdate(draw);
