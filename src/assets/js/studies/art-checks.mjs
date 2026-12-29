export const load = (code) => new Function(`${code}\nreturn createRow;`)();

const FILMS = [
  { id: 'a', name: 'The Long Tide', stock: '/art/a-stock.jpg' },
  { id: 'b', name: 'Half a Map', stock: '/art/b-stock.jpg' },
  { id: 'c', name: 'Signal Hill' },
];
const PICKS = { a: '/art/a-7.jpg', b: '/art/b-2.jpg', c: '/art/c-4.jpg' };

function open(create) {
  const seen = [];
  const row = create(FILMS.map((f) => ({ ...f })), { render: (cards) => seen.push(cards.map((c) => ({ ...c }))) });
  return { row, seen, now: () => seen.at(-1) || [] };
}

const srcs = (cards) => cards.map((c) => `${c.id}=${c.src}`).join(' ');
const directives = (header) => String(header).toLowerCase().split(',').map((d) => d.trim());

const check = (name, body) => ({
  name,
  async passes(create) {
    try {
      return !!body(() => open(create));
    } catch {
      return false;
    }
  },
});

export const checks = [
  check('Every poster keeps its room, two wide to three high', (start) => {
    const a = start();
    a.row.picked({ ...PICKS });
    return a.now().length === 3 && a.now().every((c) => c.width > 0 && c.height > 0 && Math.abs(c.width / c.height - 2 / 3) < 0.01);
  }),
  check('Every poster is labelled with its film', (start) => {
    const a = start();
    a.row.picked({ ...PICKS });
    return a.now().map((c) => c.alt).join('|') === 'The Long Tide|Half a Map|Signal Hill';
  }),
  check('A missing pick falls back to stock, then the default', (start) => {
    const a = start();
    a.row.picked({ a: PICKS.a });
    const some = srcs(a.now()) === 'a=/art/a-7.jpg b=/art/b-stock.jpg c=/art/default.jpg';
    const b = start();
    b.row.picked(null);
    return some && srcs(b.now()) === 'a=/art/a-stock.jpg b=/art/b-stock.jpg c=/art/default.jpg';
  }),
  check('A later pick changes nothing on screen', (start) => {
    const a = start();
    a.row.picked({ a: PICKS.a });
    a.row.picked({ ...PICKS, a: '/art/a-9.jpg' });
    a.row.picked(null);
    return a.seen.length === 1;
  }),
  check('The next visit uses the newest picks', (start) => {
    const a = start();
    a.row.picked({ ...PICKS });
    a.row.picked({ a: '/art/a-9.jpg' });
    a.row.picked(null);
    a.row.revisit();
    return a.seen.length === 2 && srcs(a.now()) === 'a=/art/a-9.jpg b=/art/b-2.jpg c=/art/c-4.jpg';
  }),
  check('The list is private, and the picture files are cached for everyone', (start) => {
    const a = start();
    const list = directives(a.row.cacheControl('/picks'));
    const file = directives(a.row.cacheControl('/art/a-7.jpg'));
    const age = (header) => Number((header.find((d) => d.startsWith('max-age=')) || '=0').split('=')[1]);
    return (list.includes('private') || list.includes('no-store'))
      && !list.includes('public')
      && !list.includes('immutable')
      && !list.some((d) => d.startsWith('s-maxage'))
      && age(list) <= 3600
      && !['private', 'no-store', 'no-cache'].some((d) => file.includes(d))
      && file.includes('immutable')
      && age(file) >= 2592000;
  }),
];
