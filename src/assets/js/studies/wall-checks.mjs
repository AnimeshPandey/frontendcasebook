export const load = (code) => new Function(`${code}\nreturn createWall;`)();

const pic = (id, height) => ({ id, width: 400, height: height * 4 });

function open(create, { columns = 2, gap = 10, tie = 8 } = {}) {
  const spots = new Map();
  const seen = { y: 0 };
  const it = create({
    columns,
    width: 100,
    gap,
    tie,
    scrollTop: () => seen.y,
    scrollTo: (y) => (seen.y = y),
    place: (id, column, top, height) => spots.set(id, { column, top, height }),
  });
  return {
    it,
    seen,
    spots,
    at: (id) => {
      const s = spots.get(id);
      return s ? `${s.column} ${s.top} ${s.height}` : '';
    },
  };
}

const check = (name, body) => ({
  name,
  async passes(create) {
    try {
      return !!body((options) => open(create, options));
    } catch {
      return false;
    }
  },
});

const all = (wall, ids) => ids.map((id) => wall.at(id)).join(', ');

export const checks = [
  check('Each place is sized from the picture’s shape, before it loads', (start) => {
    const a = start();
    a.it.add([pic('a', 150), pic('b', 80)]);
    const b = start();
    b.it.add([{ id: 'x', width: 300, height: 200 }, { id: 'y', width: 300, height: 100 }]);
    return all(a, ['a', 'b']) === '0 0 150, 1 0 80' && all(b, ['x', 'y']) === '0 0 67, 1 0 33';
  }),
  check('Each picture goes to the shortest column, in order', (start) => {
    const a = start();
    a.it.add([pic('a', 150), pic('b', 80), pic('c', 40), pic('d', 100)]);
    return all(a, ['c', 'd']) === '1 90 40, 1 140 100';
  }),
  check('Nearly level columns count as level: the leftmost wins', (start) => {
    const a = start();
    a.it.add([pic('a', 100), pic('b', 96), pic('c', 50)]);
    const near = a.at('c');
    const b = start();
    b.it.add([pic('a', 100), pic('b', 80), pic('c', 50)]);
    const c = start({ gap: 20, tie: 4 });
    c.it.add([pic('a', 100), pic('b', 96), pic('c', 50), pic('d', 10)]);
    const d = start({ gap: 20, tie: 4 });
    d.it.add([pic('a', 100), pic('b', 95), pic('c', 50)]);
    return near === '0 110 50' && b.at('c') === '1 90 50' && all(c, ['c', 'd']) === '0 120 50, 1 116 10' && d.at('c') === '1 115 50';
  }),
  check('Adding more moves nothing that is already there', (start) => {
    const a = start();
    a.it.add([pic('a', 150), pic('b', 80), pic('c', 40)]);
    const before = all(a, ['a', 'b', 'c']);
    a.it.add([pic('d', 200), pic('e', 30)]);
    return before === '0 0 150, 1 0 80, 1 90 40' && all(a, ['a', 'b', 'c']) === before && all(a, ['d', 'e']) === '1 140 200, 0 160 30';
  }),
  check('A new width places every picture again, in the same order', (start) => {
    const a = start();
    a.it.add([pic('a', 150), pic('b', 80), pic('c', 40)]);
    a.it.resize(3, 60);
    a.it.add([pic('d', 100)]);
    return all(a, ['a', 'b', 'c', 'd']) === '0 0 90, 1 0 48, 2 0 24, 2 34 60';
  }),
  check('The picture at the top of the screen stays at the top', (start) => {
    const rows = [pic('a', 100), pic('b', 100), pic('c', 100), pic('d', 100), pic('e', 100), pic('f', 100)];
    const a = start();
    a.it.add(rows);
    a.seen.y = 220;
    a.it.resize(1, 100);
    const whole = a.seen.y;
    const resized = (y, columns, width) => {
      const b = start();
      b.it.add(rows);
      b.seen.y = y;
      b.it.resize(columns, width);
      return b.seen.y;
    };
    return whole === 440 && resized(160, 1, 100) === 270 && resized(160, 1, 200) === 520 && resized(105, 1, 200) === 415 && resized(105, 3, 100) === 0;
  }),
];
