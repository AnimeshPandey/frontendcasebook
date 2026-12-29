export const load = (code) => new Function(`${code}\nreturn createClock;`)();

const check = (name, body) => ({
  name,
  async passes(create) {
    try {
      return !!body(() => create(5000, 0));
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
    return c.at(4000) === 0.4;
  }),
  check('A hold keeps its place', (clock) => {
    const c = clock();
    c.ready(0);
    c.stop('hold', 1000);
    if (c.at(3000) !== 0.2) return false;
    c.go('hold', 3000);
    return c.at(4000) === 0.4;
  }),
  check('A hidden tab costs no time', (clock) => {
    const c = clock();
    c.ready(0);
    c.stop('hidden', 1000);
    c.go('hidden', 60000);
    return c.at(61000) === 0.4;
  }),
  check('Letting go does not restart a story that is stopped for another reason', (clock) => {
    const c = clock();
    c.ready(0);
    c.stop('button', 1000);
    c.stop('hold', 2000);
    c.go('hold', 3000);
    if (c.at(5000) !== 0.2) return false;
    const late = clock();
    late.stop('hidden', 0);
    late.ready(1000);
    return late.at(3000) === 0;
  }),
  check('It ends at full and stays there', (clock) => {
    const c = clock();
    c.ready(0);
    return c.at(5000) === 1 && c.at(99999) === 1;
  }),
];
