import { first } from './starter/station.js';

let now = first;
const change = (id, patch) => {
  now = now.map((train) => (train.id === id ? { ...train, ...patch } : { ...train }));
  return now;
};

export default {
  push: [
    [3000, 'board', change('a', { platform: '8' })],
    [6000, 'board', change('c', { status: 'Departed' })],
    [6100, 'board', change('c', { status: 'Boarding' })],
    [9000, 'board', change('b', { status: 'Cancelled' })],
    [10000, 'board', change('e', { status: 'Cancelled' })],
    [11500, 'board', change('e', { status: 'Late 9 min' })],
  ],
};
