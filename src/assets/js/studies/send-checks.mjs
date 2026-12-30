export const load = (code) => new Function(`${code}\nreturn createOutbox;`)();

// Timers run in due order, including ones set while waiting.
const world = (results = []) => {
  const timers = [];
  const delivered = [];
  let now = 0;
  const env = {
    later: (run, ms) => timers.push({ due: now + ms, run }),
    deliver: (message) => {
      const ok = results.shift() ?? true;
      if (ok) delivered.push(message);
      return ok;
    },
  };
  const wait = (ms) => {
    const until = now + ms;
    for (;;) {
      const next = timers.filter((t) => t.due <= until).sort((a, b) => a.due - b.due)[0];
      if (!next) break;
      timers.splice(timers.indexOf(next), 1);
      now = next.due;
      next.run();
    }
    now = until;
  };
  return { env, delivered, wait };
};

const note = { to: 'brandt', body: 'Hello' };

const check = (name, body) => ({
  name,
  passes(createOutbox) {
    try {
      return body(createOutbox);
    } catch {
      return false;
    }
  },
});

const alike = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const undone = (got, status, message) => got.status === status && alike(got.message ?? null, message);

export const checks = [
  check('Nothing leaves before the undo time is up, and then it does', (create) => {
    const w = world();
    const box = create(w.env);
    const first = box.send('a', note, 10000) === 'waiting';
    w.wait(9999);
    const held = w.delivered.length === 0 && box.status('a') === 'waiting' && box.status('zz') === 'unknown';
    w.wait(1);
    return first && held && w.delivered.length === 1 && alike(w.delivered[0], note) && box.status('a') === 'sent';
  }),
  check('Undo in time stops it and hands the message back', (create) => {
    const w = world();
    const box = create(w.env);
    box.send('a', note, 10000);
    box.send('b', { to: 'ada', body: 'Hi' }, 10000);
    w.wait(9999);
    const got = box.undo('a');
    const again = box.undo('a');
    w.wait(60000);
    return undone(got, 'cancelled', note) && undone(again, 'cancelled', note) && box.status('a') === 'cancelled' && w.delivered.map((m) => m.to).join() === 'ada';
  }),
  check('Undo that is too late says so', (create) => {
    const w = world();
    const box = create(w.env);
    box.send('a', note, 5000);
    w.wait(5000);
    return undone(box.undo('a'), 'sent', null) && box.status('a') === 'sent' && w.delivered.length === 1;
  }),
  check('The same message asked for twice goes once', (create) => {
    const w = world();
    const box = create(w.env);
    box.send('a', note, 10000);
    w.wait(8000);
    const second = box.send('a', { to: 'brandt', body: 'Changed' }, 1);
    w.wait(1);
    const unchanged = w.delivered.length === 0;
    w.wait(1999);
    const onTime = unchanged && w.delivered.length === 1 && alike(w.delivered[0], note);
    const third = box.send('a', note, 10000);
    w.wait(60000);
    return second === 'waiting' && onTime && third === 'sent' && w.delivered.length === 1;
  }),
  check('A repeat arriving after Undo does not bring it back', (create) => {
    const w = world();
    const box = create(w.env);
    box.send('a', note, 10000);
    box.undo('a');
    const late = box.send('a', note, 10000);
    const early = box.undo('b');
    const after = box.send('b', note, 10000);
    box.send('a', { to: 'brandt', body: 'Changed' }, 10000);
    w.wait(60000);
    return late === 'cancelled' && undone(early, 'cancelled', null) && after === 'cancelled' && undone(box.undo('a'), 'cancelled', note) && w.delivered.length === 0;
  }),
  check('A failed delivery is not called sent, and is tried again', (create) => {
    const w = world([false, false, false, false]);
    const box = create(w.env);
    box.send('a', note, 1000);
    w.wait(1000);
    const failed = box.status('a') === 'waiting' && w.delivered.length === 0;
    w.wait(600000);
    const done = box.status('a') === 'sent' && w.delivered.length === 1 && undone(box.undo('a'), 'sent', null);
    const stopped = world([false]);
    const other = create(stopped.env);
    other.send('a', note, 1000);
    stopped.wait(1000);
    other.send('a', note, 0);
    stopped.wait(0);
    const quiet = stopped.delivered.length === 0;
    const cancel = other.undo('a');
    stopped.wait(600000);
    return failed && done && quiet && undone(cancel, 'cancelled', note) && stopped.delivered.length === 0;
  }),
];
