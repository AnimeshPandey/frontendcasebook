// receive(reading) gets { taken, at, accuracy }: the second it was measured,
// metres along the road, and how many metres it may be out by.
// draw(now) returns { at, age }: where to draw the car, and how old the newest
// reading is. It returns null before any reading.
function createTracker() {
  const BEHIND = 9; // one gap between readings, plus the usual travel time
  const readings = [];
  return {
    receive(reading) {
      // Older than what we hold: slotting it in could pull the car back.
      if (reading.accuracy > 50 || reading.taken <= readings.at(-1)?.taken) return;
      readings.push(reading);
    },
    draw(now) {
      if (!readings.length) return null;
      const when = now - BEHIND;
      const i = readings.findIndex((r) => r.taken > when);
      const next = i < 0 ? readings.at(-1) : readings[i];
      const prev = i > 0 ? readings[i - 1] : next;
      const part = next.taken > prev.taken ? (when - prev.taken) / (next.taken - prev.taken) : 0;
      return { at: prev.at + (next.at - prev.at) * part, age: now - readings.at(-1).taken };
    },
  };
}
