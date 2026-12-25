import * as sign from './show.js';

window.sign = sign;
const board = document.querySelector('[data-sign]');
let ticket = 198;
document.querySelector('[data-next]').addEventListener('click', () => { ticket += 1; sign.showTicket(board, ticket); });
