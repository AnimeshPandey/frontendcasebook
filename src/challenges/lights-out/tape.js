const has = (body, seat) => JSON.stringify(body ?? null).includes(`"${seat}"`);

export default {
  push: [[4000, 'seat-sold', { seat: 'C6' }]],
  net: [
    { when: (r) => r.method === 'POST' && r.path === '/hold' && has(r.body, 'B5'), after: 500, status: 409, body: { taken: ['B5'] } },
    { when: (r) => r.method === 'POST' && r.path === '/hold', after: 500, body: { heldUntil: 600 } },
  ],
};
