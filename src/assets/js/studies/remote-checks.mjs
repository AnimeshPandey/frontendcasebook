export const load = (code) => new Function(`${code}\nreturn createRemote;`)();

function open(create) {
  let now = 100000;
  const timers = [];
  const sent = [];
  const it = create({
    now: () => now,
    send: (command) => sent.push(command.type),
    later: (fn, ms) => {
      const timer = { fn, due: now + ms, on: true };
      timers.push(timer);
      return () => (timer.on = false);
    },
  });
  const wait = (ms) => {
    const end = now + ms;
    for (;;) {
      const [t] = timers.filter((t) => t.on && t.due <= end).sort((x, y) => x.due - y.due);
      if (!t) break;
      now = t.due;
      t.on = false;
      t.fn();
    }
    now = end;
  };
  const hear = (v, playing, position, ago = 0) => it.receive({ v, playing, position, at: now - ago });
  const see = (label, position) => {
    const view = it.view();
    return view.label === label && (position === undefined || view.position === position);
  };
  return { it, sent, wait, hear, see };
}

const check = (name, body) => ({
  name,
  passes(create) {
    try {
      return !!body(() => open(create));
    } catch {
      return false;
    }
  },
});

export const checks = [
  check('An older message never replaces a newer one', (start) => {
    const a = start();
    a.hear(2, false, 90);
    a.hear(1, true, 60);
    a.hear(2, true, 60);
    const b = start();
    b.hear(1, false, 90);
    b.hear(2, true, 90);
    return a.see('paused', 90) && b.see('playing', 90);
  }),
  check('The position moves while playing, counted from when it was true', (start) => {
    const a = start();
    a.hear(1, true, 60, 10000);
    const late = a.see('playing', 70);
    a.wait(20000);
    const moved = a.see('playing', 90);
    a.hear(2, false, 90);
    a.wait(30000);
    return late && moved && a.see('paused', 90);
  }),
  check('A press sends play or pause, never "toggle"', (start) => {
    const a = start();
    a.it.press();
    const quiet = a.sent.length === 0;
    a.hear(1, true, 60);
    a.it.press();
    a.wait(500);
    a.it.press();
    const b = start();
    b.hear(1, false, 60);
    b.it.press();
    return quiet && a.sent.join() === 'pause,pause' && b.sent.join() === 'play';
  }),
  check('The label does not claim what the player has not said', (start) => {
    const a = start();
    a.hear(1, true, 60);
    a.it.press();
    a.wait(1000);
    const waiting = a.see('pausing', 61);
    a.hear(2, false, 61);
    const b = start();
    b.hear(1, false, 60);
    b.it.press();
    b.wait(2000);
    const starting = b.see('starting', 60);
    b.hear(2, true, 60);
    return waiting && a.see('paused', 61) && starting && b.see('playing', 60);
  }),
  check('After five seconds of silence it says it cannot reach the player', (start) => {
    const a = start();
    a.hear(1, true, 60);
    a.it.press();
    a.wait(4000);
    const early = a.see('pausing');
    a.wait(1500);
    const silent = a.see('unreachable', 65);
    a.it.press();
    const again = a.see('pausing') && a.sent.join() === 'pause,pause';
    a.hear(2, false, 66);
    const b = start();
    b.hear(1, true, 60);
    b.it.press();
    b.wait(1000);
    b.hear(2, false, 61);
    b.wait(10000);
    const c = start();
    c.hear(1, true, 60);
    c.it.press();
    c.wait(4000);
    c.it.press();
    c.wait(4000);
    return early && silent && again && a.see('paused', 66) && b.see('paused', 61) && c.see('pausing');
  }),
  check('Only a newer state that matches ends the wait', (start) => {
    const a = start();
    a.hear(5, true, 60);
    a.it.press();
    a.hear(4, false, 30);
    const old = a.see('pausing');
    a.hear(6, true, 120);
    const other = a.see('pausing', 120);
    a.hear(7, false, 121);
    const done = a.see('paused', 121);
    a.hear(8, true, 121);
    const elsewhere = a.see('playing', 121);
    a.hear(9, false, 121);
    a.it.press();
    return old && other && done && elsewhere && a.sent.join() === 'pause,play';
  }),
];
