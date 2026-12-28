export const load = (code) => new Function(`${code}\nreturn createReads;`)();

const settle = () => new Promise((resolve) => setTimeout(resolve));

// A stand-in server and clock. Nine messages are here and she has read the first two.
function world(create) {
  const timers = [];
  const w = { got: [], fail: false };
  const app = create({
    ids: [101, 103, 104, 108, 109, 115, 117, 120, 122],
    mark: 103,
    send(id) {
      const result = w.fail ? Promise.reject(new Error('offline')) : Promise.resolve();
      if (!w.fail) w.got.push(id);
      result.catch(() => {});
      return result;
    },
    later: (fn) => timers.push(fn),
  });
  w.app = app;
  w.wait = async () => {
    for (const fn of timers.splice(0)) fn();
    await settle();
  };
  w.is = (mark, unread) => app.view().mark === mark && app.view().unread === unread;
  return w;
}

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
  check('What she read on another device is read here too', async (w) => {
    w.app.remote(109);
    await w.wait();
    w.app.leave();
    await settle();
    return w.is(109, 4) && w.got.length === 0;
  }),
  check('An old report never brings messages back', async (w) => {
    w.app.remote(117);
    w.app.remote(104);
    w.app.seen(109, true);
    await w.wait();
    return w.is(117, 2) && w.got.length === 0;
  }),
  check('The count stays right when messages come twice or out of order', async (w) => {
    if (!w.is(103, 7)) return false;
    for (const id of [130, 130, 125, 125, 102]) w.app.message(id);
    if (!w.is(103, 9)) return false;
    w.app.remote(130);
    w.app.message(130);
    w.app.message(108);
    return w.is(130, 0);
  }),
  check('Nothing is read while the screen is hidden', async (w) => {
    w.app.seen(120, false);
    w.app.leave();
    await w.wait();
    if (!w.is(103, 7) || w.got.some((id) => id !== 103)) return false;
    w.app.seen(104, true);
    return w.is(104, 6);
  }),
  check('Reading several messages sends one report, and a failed one is tried again', async (w) => {
    for (const id of [104, 108, 109]) w.app.seen(id, true);
    await w.wait();
    if (w.got.join() !== '109') return false;
    w.fail = true;
    w.app.seen(115, true);
    w.app.seen(117, true);
    await w.wait();
    await w.wait();
    w.fail = false;
    await w.wait();
    await w.wait();
    return w.got.join() === '109,117';
  }),
  check('Leaving before the wait is over still saves the place', async (w) => {
    w.app.seen(108, true);
    w.app.leave();
    await settle();
    if (!w.got.includes(108)) return false;
    w.app.seen(109, true);
    w.app.leave();
    await settle();
    if (w.got.at(-1) !== 109) return false;
    w.app.seen(115, true);
    await w.wait();
    if (w.got.at(-1) !== 115) return false;
    w.app.seen(117, true);
    w.fail = true;
    w.app.leave();
    await settle();
    w.fail = false;
    await w.wait();
    return w.got.at(-1) === 117;
  }),
];
