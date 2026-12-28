export const load = (code) => new Function(`${code}\nreturn createFeed;`)();

// A stand-in for the network: it records what was asked for and what was cancelled.
function feed(create) {
  const asked = [];
  const app = create((id, seconds) => {
    const request = { id, seconds, cancelled: false, cancel() { this.cancelled = true; } };
    asked.push(request);
    return request;
  });
  return { app, asked, live: () => asked.filter((r) => !r.cancelled) };
}

const check = (name, body) => ({
  name,
  async passes(create) {
    try {
      return !!body(feed(create));
    } catch {
      return false;
    }
  },
});

const NORMAL = { saveData: false };
const full = (live, id) => live().some((r) => r.id === id && r.seconds === 15);
const only = (live, id) => live().every((r) => r.id === id);

export const checks = [
  check('Whichever clip is on screen is asked for in full', ({ app, live }) => {
    for (const id of [4, 5, 9, 4]) {
      app.show(id, NORMAL);
      if (!full(live, id)) return false;
    }
    return true;
  }),
  check('The next clip gets a head start of 2 to 5 seconds', ({ app, live }) => {
    app.show(4, NORMAL);
    const next = live().filter((r) => r.id === 5);
    return next.length > 0 && next.every((r) => r.seconds >= 2 && r.seconds <= 5);
  }),
  check('Nothing more than two clips ahead is fetched', ({ app, asked }) => {
    app.show(4, NORMAL);
    return asked.every((r) => r.id <= 6);
  }),
  check('A clip swiped past is cancelled', ({ app, asked, live }) => {
    app.show(0, NORMAL);
    app.show(1, NORMAL);
    if (live().some((r) => r.id === 0)) return false;
    app.show(5, NORMAL);
    return asked.length > 0 && live().every((r) => r.id >= 5);
  }),
  check('With Data Saver on, only the clip on screen is left fetching', ({ app, asked, live }) => {
    app.show(2, { saveData: true });
    if (!asked.length || !asked.every((r) => r.id === 2)) return false;
    app.show(3, NORMAL);
    app.show(4, { saveData: true });
    return full(live, 4) && only(live, 4);
  }),
  check('Showing the same clip again asks for nothing new', ({ app, asked, live }) => {
    app.show(3, NORMAL);
    const before = asked.length;
    app.show(3, NORMAL);
    return before > 0 && asked.length === before && full(live, 3);
  }),
];
