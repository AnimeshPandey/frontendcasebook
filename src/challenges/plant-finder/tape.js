const plant = (id, name, price) => ({ id, name, price });
const ROSEMARY = plant(1, 'Rosemary', 450);
const ROWAN = plant(2, 'Rowan', 2400);
const ROSE = plant(3, 'Rose', 1200);
const RUE = plant(4, 'Rue', 380);

// Each reply is a list of { id, name, price }, with the price in pence.
export default {
  net: [
    { when: 'GET /plants?q=r', after: 700, body: [ROSEMARY, ROWAN, ROSE, RUE] },
    { when: 'GET /plants?q=ro', after: 900, body: [ROSEMARY, ROWAN, ROSE] },
    { when: 'GET /plants?q=ros', after: 400, body: [ROSEMARY, ROSE] },
    { when: 'GET /plants?q=rose', after: 200, body: [ROSE, ROSEMARY] },
    { when: 'GET /plants?q=fern', after: 300, status: 503, times: 1, body: 'The shop server is busy' },
    { when: 'GET /plants?q=fern', after: 300, body: [plant(5, 'Lady fern', 900), plant(6, 'Tree fern', 6500)] },
    { when: 'GET /plants?q=fig', after: 1500, body: [plant(7, 'Fig', 1800)] },
    { when: 'GET /plants?q=sed', after: 100, body: [plant(8, 'Sedum <b>Matrona</b>', 650)] },
    { when: 'GET /plants?q=zzz', after: 200, body: [] },
  ],
};
