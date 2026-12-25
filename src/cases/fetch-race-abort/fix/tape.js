const plant = (id, name) => ({ id, name });
const ROSEMARY = plant(1, 'Rosemary');
const ROWAN = plant(2, 'Rowan');
const ROSE = plant(3, 'Rose');
const RUE = plant(4, 'Rue');

// The shorter the word, the slower the reply, so the oldest search answers last.
export default {
  net: [
    { when: 'GET /plants?q=r', after: 700, body: [ROSEMARY, ROWAN, ROSE, RUE] },
    { when: 'GET /plants?q=ro', after: 900, body: [ROSEMARY, ROWAN, ROSE] },
    { when: 'GET /plants?q=ros', after: 400, body: [ROSEMARY, ROSE] },
    { when: 'GET /plants?q=rose', after: 200, body: [ROSE, ROSEMARY] },
    { when: 'GET /plants?q=fig', after: 1500, body: [plant(7, 'Fig')] },
  ],
};
