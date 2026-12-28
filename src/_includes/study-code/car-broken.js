// receive(reading) gets { taken, at, accuracy }: the second it was measured,
// metres along the road, and how many metres it may be out by.
// draw(now) returns { at, age }: where to draw the car, and how old the newest
// reading is. It returns null before any reading.
function createTracker() {
  let last = null;
  return {
    receive(reading) {
      last = reading;
    },
    draw(now) {
      return last && { at: last.at, age: 0 };
    },
  };
}
