export const load = (code) => new Function(`${code}\nreturn createPull;`)();

const tick = () => new Promise((done) => setTimeout(done));

function screen(create, { anchors = false } = {}) {
  const calls = [];
  const seen = { spinner: false, error: '', added: 0 };
  let top = 0;
  let height = 1000;
  const view = {
    get top() { return top; },
    set top(v) { top = v; },
    get height() { return height; },
    add(items) {
      const grown = items.length * 50;
      height += grown;
      seen.added += items.length;
      // A browser with scroll anchoring moves the position itself.
      if (anchors && top > 0) top += grown;
    },
    spinner(on) { seen.spinner = !!on; },
    error(message) { seen.error = message || ''; },
  };
  const pull = create(view, () => new Promise((ok, no) => {
    const call = { done: false };
    call.ok = async (items = ['a', 'b']) => { call.done = true; ok(items); await tick(); };
    call.no = async () => { call.done = true; no(new Error('offline')); await tick(); };
    calls.push(call);
  }));
  const gesture = async (...ys) => {
    pull.start(ys[0]);
    for (const y of ys.slice(1)) pull.move(y);
    pull.end();
    await tick();
  };
  const button = async () => { pull.refresh(); await tick(); };
  return { view, pull, calls, seen, gesture, button };
}

const check = (name, body) => ({
  name,
  async passes(create) {
    try {
      return !!await body((options) => screen(create, options));
    } catch {
      return false;
    }
  },
});

export const checks = [
  check('A pull past 60 refreshes once, when let go', async (open) => {
    const short = open();
    await short.gesture(100, 130, 160);
    const a = open();
    a.pull.start(100);
    a.pull.move(161);
    await tick();
    const early = a.calls.length;
    a.pull.end();
    await tick();
    const spinning = a.seen.spinner;
    await a.calls[0]?.ok();
    const done = !a.seen.spinner && a.seen.added === 2 && a.seen.error === '';
    // A tap after a pull is not a second pull.
    await a.gesture(100);
    return short.calls.length === 0 && early === 0 && a.calls.length === 1 && spinning && done;
  }),
  check('A swipe that starts mid-list never refreshes', async (open) => {
    const a = open();
    a.view.top = 300;
    a.pull.start(100);
    a.pull.move(250);
    a.view.top = 0;
    a.pull.move(500);
    a.pull.end();
    await tick();
    const none = a.calls.length === 0;
    await a.gesture(100, 200);
    return none && a.calls.length === 1;
  }),
  check('Dragging back up cancels the pull', async (open) => {
    const a = open();
    await a.gesture(100, 220, 120);
    const b = open();
    await b.gesture(100, 220, 90);
    return a.calls.length === 0 && b.calls.length === 0;
  }),
  check('One refresh runs at a time', async (open) => {
    const a = open();
    await a.button();
    await a.button();
    await a.gesture(100, 200);
    const one = a.calls.length === 1;
    await a.calls[0].ok();
    await a.button();
    return one && a.calls.length === 2;
  }),
  check('A failure stops the spinner, says so and lets you retry', async (open) => {
    const a = open();
    await a.gesture(100, 200);
    await a.calls[0].no();
    const told = !a.seen.spinner && a.seen.error !== '' && a.seen.added === 0;
    await a.gesture(100, 200);
    const cleared = a.seen.error === '';
    await a.calls[1]?.ok();
    return told && cleared && a.calls.length === 2 && a.seen.added === 2;
  }),
  check('New items keep the reader\'s place', async (open) => {
    const at = [];
    for (const anchors of [false, true]) {
      const a = open({ anchors });
      await a.button();
      a.view.top = 300;
      await a.calls[0].ok(['a', 'b', 'c']);
      const b = open({ anchors });
      await b.gesture(100, 200);
      await b.calls[0].ok();
      at.push(a.view.top === 450 && b.view.top === 0);
    }
    return at.every(Boolean);
  }),
];
