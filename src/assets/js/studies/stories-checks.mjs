export const load = (code) => new Function(`${code}\nreturn createClock;`)();

const near = (a, b) => Math.abs(a - b) < 1e-9;

const check = (name, body) => ({
  name,
  async passes(create) {
    try {
      return !!body(() => create(5000, 0), create);
    } catch {
      return false;
    }
  },
});

export const checks = [
  check('The bar stays empty until the picture arrives', (clock) => {
    const c = clock();
    c.stop('hold', 100);
    c.go('hold', 200);
    return c.at(1000) === 0;
  }),
  check('It starts from the moment the picture arrives', (clock) => {
    const c = clock();
    c.ready(2000);
    return near(c.at(4000), 0.4);
  }),
  check('A hold keeps its place', (clock) => {
    const c = clock();
    c.ready(0);
    c.stop('hold', 1000);
    if (!near(c.at(3000), 0.2)) return false;
    c.go('hold', 3000);
    return near(c.at(4000), 0.4);
  }),
  check('A hidden tab costs no time', (clock) => {
    const c = clock();
    c.ready(0);
    c.stop('hidden', 1000);
    c.go('hidden', 60000);
    return near(c.at(61000), 0.4);
  }),
  check('It runs again only when every reason has ended', (clock) => {
    for (const released of [['button', 'hold'], ['hold', 'button']]) {
      const c = clock();
      c.ready(0);
      c.stop('button', 1000);
      c.stop('hold', 2000);
      c.go(released[0], 3000);
      if (!near(c.at(4000), 0.2)) return false;
      c.go(released[1], 4000);
      if (!near(c.at(5000), 0.4)) return false;
    }
    const late = clock();
    late.stop('hidden', 0);
    late.ready(1000);
    return late.at(3000) === 0;
  }),
  check('A repeated stop, or a go for a reason that never stopped it, changes nothing', (clock) => {
    const c = clock();
    c.ready(0);
    c.go('hold', 500);
    c.stop('hidden', 1000);
    c.stop('hidden', 2000);
    c.go('hidden', 3000);
    return near(c.at(4000), 0.4);
  }),
  check('It takes the length given, ends at full and stays there', (clock, create) => {
    const c = clock();
    c.ready(0);
    const short = create(2000, 0);
    short.ready(0);
    return near(short.at(1000), 0.5) && c.at(5000) === 1 && c.at(99999) === 1;
  }),
];
