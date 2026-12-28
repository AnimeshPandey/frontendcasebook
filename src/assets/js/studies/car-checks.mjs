export const load = (code) => new Function(`${code}\nreturn createTracker;`)();

const reading = (taken, at, accuracy = 8) => ({ taken, at, accuracy });
const near = (got, want) => Math.abs(got - want) < 0.5;

function feed(create, ...readings) {
  const tracker = create();
  for (const r of readings) tracker.receive(r);
  return tracker;
}

const check = (name, body) => ({
  name,
  async passes(create) {
    try {
      return !!body(create);
    } catch {
      return false;
    }
  },
});

export const checks = [
  check('Draws nothing before the first reading, then draws it', (create) => {
    const tracker = create();
    if (tracker.draw(1) !== null) return false;
    tracker.receive(reading(0, 40));
    return near(tracker.draw(1).at, 40);
  }),
  check('Between two readings, the car is between them, and keeps moving', (create) => {
    const tracker = feed(create, reading(0, 0), reading(8, 80), reading(16, 160));
    const [a, b, c] = [13, 15, 17].map((now) => tracker.draw(now).at);
    return a > 0 && a < 80 && b > a && c > b && c <= 160;
  }),
  check('A reading that arrives late does not send the car backwards', (create) => {
    const tracker = feed(create, reading(0, 0), reading(8, 80), reading(24, 240));
    const before = tracker.draw(33).at;
    tracker.receive(reading(16, 160));
    const after = tracker.draw(34);
    return after.at >= before && after.age === 10;
  }),
  check('A vague reading does not move the car', (create) => {
    const tracker = feed(create, reading(0, 0), reading(8, 80));
    const clean = feed(create, reading(0, 0), reading(8, 80));
    tracker.receive(reading(16, 15, 150));
    return [18, 22, 26].every((now) => near(tracker.draw(now).at, clean.draw(now).at));
  }),
  check('With no new readings, the car stops at the last one', (create) => {
    const tracker = feed(create, reading(0, 0), reading(8, 80));
    return [40, 90].every((now) => near(tracker.draw(now).at, 80));
  }),
  check('It says how old the newest reading is', (create) => {
    const tracker = feed(create, reading(0, 0), reading(8, 80));
    return tracker.draw(30).age === 22 && tracker.draw(31).age === 23;
  }),
];
