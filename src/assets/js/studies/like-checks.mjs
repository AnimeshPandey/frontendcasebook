export const load = (code) => new Function(`${code}\nreturn createLike;`)();

const tick = () => new Promise((done) => setTimeout(done));

function app(create, liked = false) {
  const calls = [];
  let screen = {};
  const send = (liked) => {
    const call = { liked, done: false };
    const reply = new Promise((ok, no) => {
      call.ok = async () => { call.done = true; ok(); await tick(); };
      call.no = async () => { call.done = true; no(new Error('offline')); await tick(); };
    });
    calls.push(call);
    return reply;
  };
  const like = create(send, (next) => { screen = next; }, { liked, others: 1204 });
  const open = () => calls.filter((c) => !c.done);
  // Answers every request, and reports whether any two were on the way at once.
  const settle = async () => {
    let alone = true;
    await tick();
    while (open().length) {
      if (open().length > 1) alone = false;
      await open()[0].ok();
    }
    return alone;
  };
  const shows = (liked, count) => screen.liked === liked && screen.count === count;
  // A send may start a moment after the tap, so each action is given one tick.
  const tap = async () => { like.tap(); await tick(); };
  const double = async () => { like.doubleTap(); await tick(); };
  const reload = async (post) => { like.reload(post); await tick(); };
  return { tap, double, reload, calls, open, settle, shows };
}

const check = (name, body) => ({
  name,
  async passes(create) {
    try {
      return !!await body((liked) => app(create, liked));
    } catch {
      return false;
    }
  },
});

export const checks = [
  check('A tap shows at once and sends what you want', async (start) => {
    const a = start();
    await a.tap();
    const first = a.shows(true, 1205) && a.calls.length === 1 && a.calls[0].liked === true;
    await a.settle();
    await a.tap();
    const mine = start(true);
    await mine.tap();
    const taken = mine.shows(false, 1204) && mine.calls[0]?.liked === false;
    return first && taken && a.shows(false, 1204) && a.calls[1]?.liked === false;
  }),
  check('One request at a time, and the last tap wins', async (start) => {
    const twice = start();
    await twice.tap();
    await twice.tap();
    const two = await twice.settle() && twice.shows(false, 1204) && twice.calls.at(-1).liked === false;
    const thrice = start();
    await thrice.tap();
    await thrice.tap();
    await thrice.tap();
    return two && await thrice.settle() && thrice.shows(true, 1205) && thrice.calls.at(-1).liked === true;
  }),
  check('A failed request shows what the server has', async (start) => {
    const once = start();
    await once.tap();
    await once.calls[0].no();
    const back = once.shows(false, 1204);
    const changed = start();
    await changed.tap();
    await changed.tap();
    await changed.calls[0].no();
    await changed.settle();
    const unlike = start(true);
    await unlike.tap();
    await unlike.calls[0].no();
    const still = unlike.shows(true, 1205);
    // The first request may have been saved, so the newest wish is sent anyway.
    const again = changed.calls.length > 1 && changed.calls.slice(1).every((c) => c.liked === false);
    const three = start();
    await three.tap();
    await three.tap();
    await three.tap();
    await three.calls[0].no();
    await three.settle();
    return back && still && again && changed.shows(false, 1204) && three.shows(true, 1205) && three.calls.at(-1).liked === true;
  }),
  check('The count is the others plus you', async (start) => {
    const a = start();
    await a.reload({ liked: true, count: 1208 });
    const loaded = a.shows(true, 1208);
    await a.tap();
    const without = a.shows(false, 1207) && a.calls.at(-1)?.liked === false;
    await a.settle();
    await a.reload({ liked: false, count: 1300 });
    return loaded && without && a.shows(false, 1300);
  }),
  check('A double tap only ever likes', async (start) => {
    const a = start();
    await a.double();
    const liked = a.shows(true, 1205);
    await a.settle();
    await a.double();
    await a.settle();
    return liked && a.shows(true, 1205) && a.calls.length === 1;
  }),
  check('After a failure, the next tap tries again', async (start) => {
    const a = start();
    await a.tap();
    await a.calls[0].no();
    await a.tap();
    const again = a.shows(true, 1205) && a.calls.at(-1).liked === true;
    await a.settle();
    return again && a.calls.length === 2 && a.shows(true, 1205);
  }),
];
