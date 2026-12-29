export const load = (code) => new Function(`${code}\nreturn createCursor;`)();

// A stand-in screen and link, with a clock the checks move by hand.
function world(create, view = { scrollX: 0, scrollY: 0, zoom: 1 }) {
  let now = 1000;
  let timers = [];
  const w = { view, sent: [], painted: null };
  const cursor = create({
    view: () => ({ ...w.view }),
    send: (point) => w.sent.push({ x: point.x, y: point.y, at: now }),
    paint: (x, y) => {
      w.painted = { x, y };
    },
    now: () => now,
    later: (fn, ms) => timers.push({ at: now + ms, fn }),
  });
  w.cursor = cursor;
  w.pass = (ms) => {
    const end = now + ms;
    for (;;) {
      timers.sort((a, b) => a.at - b.at);
      if (!timers.length || timers[0].at > end) break;
      const next = timers.shift();
      now = next.at;
      next.fn();
    }
    now = end;
  };
  w.draw = () => {
    cursor.draw(now);
    return w.painted;
  };
  return w;
}

const near = (point, x, y) => !!point && Math.abs(point.x - x) < 0.5 && Math.abs(point.y - y) < 0.5;

const check = (name, body) => ({
  name,
  async passes(create) {
    try {
      return !!body((view) => world(create, view));
    } catch {
      return false;
    }
  },
});

const zoomed = { scrollX: 100, scrollY: 50, zoom: 2 };

export const checks = [
  check('The first move goes at once, as a position on the board', (make) => {
    const w = make(zoomed);
    w.cursor.move(40, 20);
    return w.sent.length === 1 && near(w.sent[0], 120, 60);
  }),
  check('A second of fast moving is about ten sends', (make) => {
    const w = make();
    for (let i = 0; i < 62; i += 1) {
      w.cursor.move(i, 0);
      w.pass(16);
    }
    const gaps = w.sent.slice(1).map((s, i) => s.at - w.sent[i].at);
    return w.sent.length >= 9 && w.sent.length <= 11 && gaps.every((gap) => gap >= 99);
  }),
  check('The last position always arrives, once', (make) => {
    const w = make();
    w.cursor.move(0, 0);
    w.pass(20);
    w.cursor.move(50, 0);
    w.pass(20);
    w.cursor.move(300, 40);
    w.pass(100);
    if (w.sent.length !== 2 || !near(w.sent[1], 300, 40)) return false;
    w.pass(5000);
    if (w.sent.length !== 2) return false;
    w.cursor.move(10, 10);
    w.pass(5000);
    return w.sent.length === 3;
  }),
  check('Their point is painted where it sits in my view', (make) => {
    const w = make(zoomed);
    w.cursor.receive({ x: 120, y: 60 });
    if (!near(w.draw(), 40, 20)) return false;
    w.pass(200);
    if (!near(w.draw(), 40, 20)) return false;
    w.view = { scrollX: 0, scrollY: 0, zoom: 1 };
    return near(w.draw(), 120, 60);
  }),
  check('It glides from one point to the next, and stops there', (make) => {
    const w = make();
    w.cursor.receive({ x: 0, y: 0 });
    w.pass(100);
    w.cursor.receive({ x: 200, y: 100 });
    w.pass(50);
    if (!near(w.draw(), 100, 50)) return false;
    w.pass(500);
    return near(w.draw(), 200, 100);
  }),
  check('A point that arrives mid-glide does not make it jump', (make) => {
    const w = make();
    w.cursor.receive({ x: 0, y: 0 });
    w.pass(100);
    w.cursor.receive({ x: 200, y: 0 });
    w.pass(50);
    w.draw();
    w.cursor.receive({ x: 200, y: 300 });
    if (!near(w.draw(), 100, 0)) return false;
    w.pass(100);
    return near(w.draw(), 200, 300);
  }),
];
