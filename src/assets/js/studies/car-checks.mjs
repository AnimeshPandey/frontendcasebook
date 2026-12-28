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
  // Two speeds, fed in the order they would really arrive.
  check('Between two readings, the car is between them, and keeps moving', (create) => {
    const tracker = feed(create, reading(0, 0), reading(8, 40));
    const a = tracker.draw(13).at;
    const b = tracker.draw(15).at;
    tracker.receive(reading(16, 120));
    const c = tracker.draw(17).at;
    return a > 0 && a < 40 && b > a && c > b && c <= 120;
  }),
  // Uneven speed: slotting the old reading back in would pull the car back.
  check('A reading that arrives late does not send the car backwards', (create) => {
    const tracker = feed(create, reading(0, 0), reading(16, 160));
    const before = tracker.draw(19).at;
    tracker.receive(reading(8, 20));
    const after = tracker.draw(20);
    return after.at >= before && after.age === 4;
  }),
  check('A reading more than 50 metres unsure is ignored, and no other', (create) => {
    const tracker = feed(create, reading(0, 0), reading(8, 80));
    const clean = feed(create, reading(0, 0), reading(8, 80));
    tracker.receive(reading(16, 15, 150));
    tracker.receive(reading(20, 400, 60));
    if (![18, 22, 26].every((now) => near(tracker.draw(now).at, clean.draw(now).at))) return false;
    const fair = feed(create, reading(0, 0), reading(8, 80), reading(16, 160, 45));
    return near(fair.draw(40).at, 160);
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
