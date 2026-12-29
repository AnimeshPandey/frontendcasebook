export const load = (code) => new Function(`${code}\nreturn createEta;`)();

function open(create, { skew = 0 } = {}) {
  const seen = { shown: [], asked: 0, answer: null };
  let at = 5000;
  const WALL = 1_800_000_000_000;
  const it = create({
    now: () => at,
    wall: () => WALL + at + skew,
    ask: () => {
      seen.asked += 1;
      return Promise.resolve(seen.answer);
    },
    show: (minutes, note) => seen.shown.push({ minutes, note }),
  });
  // The server's clock is the right one.
  const estimate = (secondsLeft, reason) => ({ secondsLeft, arriveAt: WALL + at + secondsLeft * 1000, reason });
  return {
    it,
    seen,
    estimate,
    tell: (secondsLeft, reason) => it.update(estimate(secondsLeft, reason)),
    wait(seconds) {
      at += seconds * 1000;
      it.tick();
    },
    last: () => {
      const s = seen.shown.at(-1);
      return s ? `${s.minutes} ${s.note}`.trim() : '';
    },
  };
}

const check = (name, body) => ({
  name,
  async passes(create) {
    try {
      return !!(await body((options) => open(create, options)));
    } catch {
      return false;
    }
  },
});

export const checks = [
  check('Counts down from time left, whatever the phone’s clock says', (start) => {
    const a = start({ skew: 300000 });
    a.tell(720);
    const first = a.last();
    a.wait(61);
    return first === '12' && a.last() === '11';
  }),
  check('A small change leaves the number alone', (start) => {
    const a = start();
    a.tell(600);
    a.tell(660);
    const up = a.last();
    a.tell(540);
    return up === '10' && a.last() === '10';
  }),
  check('A big change shows at once, with its reason', (start) => {
    const a = start();
    a.tell(600);
    a.tell(1080, 'Road closed');
    const named = a.last();
    a.tell(360);
    return named === '18 Road closed' && a.last() === '6 changed';
  }),
  check('Silence stops the count, and any estimate starts it again', (start) => {
    const a = start();
    a.tell(600);
    a.wait(100);
    const running = a.last();
    a.wait(300);
    const stopped = a.last();
    a.wait(600);
    const still = a.last();
    const b = start();
    b.tell(600);
    b.wait(100);
    b.tell(500);
    b.wait(100);
    return running === '9' && stopped === '8 stale' && still === '8 stale' && b.last() === '7';
  }),
  check('Coming back asks again', async (start) => {
    const a = start();
    a.tell(600);
    a.seen.answer = a.estimate(240);
    await a.it.resume();
    return a.seen.asked === 1 && a.last() === '4 changed';
  }),
  check('The minutes never go below zero', (start) => {
    const a = start();
    a.tell(30);
    a.wait(100);
    return Object.is(a.seen.shown.at(-1).minutes + 0, 0) && a.seen.shown.every((s) => s.minutes >= 0);
  }),
];
