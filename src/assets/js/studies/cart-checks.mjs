export const load = (code) => new Function(`${code}\nreturn mergeCarts;`)();

const line = (id, qty, price) => ({ id, qty, price });
const shelf = (rows) => Object.fromEntries(rows.map(([id, price, left = 99]) => [id, { price, left }]));
const view = ({ lines }) => JSON.stringify(lines.map((l) => [l.id, l.qty, l.asked, l.price, l.was ?? null]));
const rows = (...list) => JSON.stringify(list);

const check = (name, body) => ({
  name,
  passes(merge) {
    try {
      return !!body(merge);
    } catch {
      return false;
    }
  },
});

export const checks = [
  check('Nothing from either cart is lost, and the account’s lines come first', (merge) => {
    const stock = shelf([['tea', 400], ['oats', 250], ['zest', 90], ['kettle', 2000]]);
    const both = merge([line('tea', 1, 400), line('oats', 1, 250)], [line('oats', 1, 250), line('zest', 1, 90), line('kettle', 1, 2000)], stock);
    const guest = merge([], [line('kettle', 2, 2000)], stock);
    const home = merge([line('tea', 2, 400)], [], stock);
    return (
      view(both) === rows(['tea', 1, 1, 400, null], ['oats', 1, 1, 250, null], ['zest', 1, 1, 90, null], ['kettle', 1, 1, 2000, null]) &&
      view(guest) === rows(['kettle', 2, 2, 2000, null]) &&
      view(home) === rows(['tea', 2, 2, 400, null]) &&
      view(merge([], [], stock)) === rows()
    );
  }),
  check('An item in both takes the higher quantity, not the sum', (merge) => {
    const stock = shelf([['rice', 600]]);
    const more = merge([line('rice', 1, 600)], [line('rice', 3, 600)], stock);
    const less = merge([line('rice', 3, 600)], [line('rice', 1, 600)], stock);
    const again = merge(more.lines.map((l) => line(l.id, l.asked, l.price)), [line('rice', 3, 600)], stock);
    return [more, less, again].every((c) => view(c) === rows(['rice', 3, 3, 600, null]));
  }),
  check('Today’s price is charged, and "was" keeps the one they saw last', (merge) => {
    const stock = shelf([['kettle', 2400], ['tea', 350], ['jam', 300], ['oats', 250]]);
    const cart = merge([line('kettle', 1, 2200), line('tea', 1, 400), line('jam', 1, 200)], [line('kettle', 1, 2000), line('jam', 1, 300), line('oats', 1, 250)], stock);
    return view(cart) === rows(['kettle', 1, 1, 2400, 2000], ['tea', 1, 1, 350, 400], ['jam', 1, 1, 300, null], ['oats', 1, 1, 250, null]);
  }),
  check('Never more than there is, and a sold out line stays', (merge) => {
    const stock = shelf([['rice', 600, 2], ['kettle', 2000, 0], ['tea', 400, 5]]);
    const cart = merge([line('kettle', 1, 2000)], [line('rice', 3, 600), line('tea', 5, 400)], stock);
    return view(cart) === rows(['kettle', 0, 1, 2000, null], ['rice', 2, 3, 600, null], ['tea', 5, 5, 400, null]);
  }),
  check('The total counts only what can be bought, at today’s price', (merge) => {
    const stock = shelf([['rice', 600, 2], ['kettle', 2400, 0], ['tea', 450]]);
    const cart = merge([line('kettle', 1, 2000), line('tea', 3, 400)], [line('rice', 5, 500)], stock);
    return cart.total === 3 * 450 + 2 * 600 && merge([], [], stock).total === 0;
  }),
  check('Neither cart is changed, so the merge can run again', (merge) => {
    const stock = shelf([['rice', 700, 1], ['tea', 400]]);
    const saved = [line('rice', 2, 600), line('tea', 2, 400)];
    const device = [line('rice', 3, 650), line('tea', 1, 400)];
    const before = JSON.stringify([saved, device, stock]);
    const first = merge(saved, device, stock);
    const second = merge(saved, device, stock);
    return JSON.stringify([saved, device, stock]) === before && first.lines.length === 2 && view(first) === view(second);
  }),
];
