export const load = (code) => new Function(`${code}\nreturn createEta;`)();

function open(create, { skew = 0 } = {}) {
  const seen = { shown: [], asked: 0, answer: null };
  let at = 5000;
  let ahead = skew;
  const WALL = 1_800_000_000_000;
  const it = create({
    now: () => at,
    wall: () => WALL + at + ahead,
    ask: () => {
      seen.asked += 1;
      return seen.answer ? Promise.resolve(seen.answer) : Promise.reject(new Error('offline'));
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
    setClock(ms) {
      ahead = ms;
    },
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
  check('Counts down from time left, whatever the phone’s clock says or does', (start) => {
    const a = start({ skew: 300000 });
    a.tell(720);
    const first = a.last();
    a.setClock(-600000);
    a.wait(61);
    return first === '12' && a.last() === '11';
  }),
  check('A change under 90 seconds leaves the count alone', (start) => {
    const a = start();
    a.tell(600);
    a.tell(689);
    const up = a.last();
    a.tell(511);
    const down = a.last();
    a.tell(690);
    const b = start();
    b.tell(600);
    b.wait(100);
    b.tell(600);
    return up === '10' && down === '10' && a.last() === '12' && b.last() === '10';
  }),
  check('A change of five minutes or more shows its reason until the next estimate', (start) => {
    const under = start();
    under.tell(600);
    under.tell(899, 'Traffic');
    const exact = start();
    exact.tell(600);
    exact.tell(900);
    const a = start();
    a.tell(600);
    a.tell(1080, 'Road closed');
    const named = a.last();
    a.wait(30);
    const kept = a.last();
    a.tell(1050, 'Road closed');
    return under.last() === '15' && exact.last() === '15 changed' && named === '18 Road closed' && kept === '18 Road closed' && a.last() === '18';
  }),
  check('Silence stops the count, and the next estimate starts it again', (start) => {
    const a = start();
    a.wait(600);
    if (a.seen.shown.length) return false;
    a.tell(600);
    a.wait(100);
    const running = a.last();
    a.wait(300);
    const stopped = a.last();
    a.wait(600);
    const still = a.last();
    a.tell(500);
    const back = a.last();
    a.wait(60);
    const b = start();
    b.tell(600);
    b.wait(400);
    b.tell(100);
    return running === '9' && stopped === '8 stale' && still === '8 stale' && back === '9' && a.last() === '8' && b.last() === '2 changed';
  }),
  check('Coming back asks again, and the old number is stale until the answer', async (start) => {
    const a = start();
    a.tell(600);
    a.seen.answer = a.estimate(240);
    await a.it.resume();
    const b = start();
    b.tell(600);
    try {
      await b.it.resume();
    } catch {}
    b.wait(30);
    return a.seen.asked === 1 && a.last() === '4 changed' && b.last() === '10 stale';
  }),
  check('The minutes never go below zero', (start) => {
    const a = start();
    a.tell(30);
    a.wait(100);
    return Object.is(a.seen.shown.at(-1).minutes + 0, 0) && a.seen.shown.every((s) => s.minutes >= 0);
  }),
];
