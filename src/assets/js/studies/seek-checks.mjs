export const load = (code) => new Function(`${code}\nreturn createPreview;`)();

const tick = () => new Promise((done) => setTimeout(done));

// Sheets arrive only when a check says so, in any order.
function world(create) {
  const w = { asked: [], sought: [], shown: [], open: new Map() };
  w.preview = create({
    duration: 480,
    load(name) {
      w.asked.push(name);
      return new Promise((resolve, reject) => w.open.set(name, { resolve, reject }));
    },
    show: (box) => w.shown.push(box && { ...box }),
    seek: (time) => w.sought.push(time),
  });
  w.box = () => w.shown.at(-1);
  w.arrive = async (name) => {
    w.open.get(name)?.resolve();
    await tick();
  };
  w.fail = async (name) => {
    w.open.get(name)?.reject(new Error('offline'));
    await tick();
  };
  return w;
}

const is = (box, from, tile, time) => box?.from === from && box.tile === tile && box.time === time;

const check = (name, body) => ({
  name,
  async passes(create) {
    try {
      return !!(await body(world(create)));
    } catch {
      return false;
    }
  },
});

export const checks = [
  check('The right tile, up to the very last second', async (w) => {
    w.preview.move(270);
    await w.arrive(2);
    if (!is(w.box(), 2, 3, 270)) return false;
    w.preview.move(480);
    await w.arrive(3);
    return is(w.box(), 3, 11, 480);
  }),
  check('Something at once, then the blurry tile while the sharp one loads', async (w) => {
    w.preview.move(250);
    if (w.box()?.time !== 250 || w.box().from !== null) return false;
    await w.arrive('all');
    if (!is(w.box(), 'all', 6, 250)) return false;
    await w.arrive(2);
    return is(w.box(), 2, 1, 250);
  }),
  check('Each sheet is asked for once, and again if it failed', async (w) => {
    for (const time of [10, 20, 130, 20, 140]) w.preview.move(time);
    const count = (name) => w.asked.filter((n) => n === name).length;
    if (count(0) !== 1 || count(1) !== 1 || count('all') !== 1) return false;
    await w.fail(1);
    await w.fail('all');
    w.preview.move(150);
    return count(1) === 2 && count('all') === 2 && count(0) === 1 && w.box()?.from === null;
  }),
  check('A late sheet never draws another moment', async (w) => {
    w.preview.move(270);
    w.preview.move(150);
    const from = w.shown.length;
    await w.arrive(2);
    if (w.box()?.from !== null || w.box().time !== 150) return false;
    await w.arrive(1);
    return is(w.box(), 1, 3, 150) && w.shown.slice(from).every((box) => box.time === 150);
  }),
  check('Dragging does not move the video', async (w) => {
    for (const time of [130, 200, 270]) w.preview.move(time);
    await w.arrive(2);
    return w.sought.length === 0 && is(w.box(), 2, 3, 270);
  }),
  check('Letting go moves the video once and closes the box', async (w) => {
    w.preview.move(130);
    w.preview.move(270);
    w.preview.release();
    w.preview.release();
    await w.arrive(2);
    if (w.sought.length !== 1 || w.sought[0] !== 270 || w.box() !== null) return false;
    w.preview.move(150);
    if (w.box()?.time !== 150) return false;
    w.preview.release();
    return w.sought.length === 2 && w.sought[1] === 150;
  }),
];
