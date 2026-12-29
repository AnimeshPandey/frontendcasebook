// See heaps.mjs for what this file is.
const order = (customerId) => [{ id: 1, customerId }];

export default {
  mistakes: [
    { edits: [['byId.set(customer.id, customer.name)', 'byId.set(customer.name, customer.id)']], args: [order(7), [{ id: 7, name: 'Ana' }]] },
    { edits: [['?? null', '|| null']], args: [order(7), [{ id: 7, name: '' }]] },
    { edits: [['new Map()', '{}'], ['byId.set(customer.id, customer.name)', 'byId[customer.id] = customer.name'], ['byId.get(order.customerId)', 'byId[order.customerId]']], args: [order('7'), [{ id: 7, name: 'Ana' }]] },
    { edits: [['byId.get(order.customerId)', 'byId.get(order.id)']], args: [order(7), [{ id: 7, name: 'Ana' }, { id: 1, name: 'Bo' }]] },
  ],
  variants: [
    { edits: [['byId.set(customer.id, customer.name);', 'if (!byId.has(customer.id)) byId.set(customer.id, customer.name);']], args: [order(7), [{ id: 7, name: 'Ana' }, { id: 7, name: 'Bo' }]] },
    { edits: [['new Map()', 'new Set()'], ['byId.set(customer.id, customer.name)', 'byId.add(customer.id)'], ['byId.get(order.customerId) ?? null', 'byId.has(order.customerId)']], args: [[{ id: 1, customerId: 7 }, { id: 2, customerId: 9 }], [{ id: 7, name: 'Ana' }]] },
  ],
  // As many orders as customers. Each count is one read of a customer's id.
  cost: {
    sizes: [1_000, 2_000, 4_000],
    args: (n, value, random, tick) => [
      Array.from({ length: n }, (_, i) => ({ id: i, customerId: i })),
      Array.from({ length: n }, (_, i) => ({ name: 'x', get id() { tick(); return i; } })),
    ],
  },
};
