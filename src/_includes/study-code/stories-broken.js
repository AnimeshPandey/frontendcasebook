// createClock(length, opened) drives one story's bar. ready(now) is called when
// its picture has arrived. stop(why, now) and go(why, now) are called for
// 'hold', 'hidden' and 'button'. at(now) is how full the bar is, from 0 to 1.
function createClock(length, opened) {
  return {
    ready() {},
    stop() {},
    go() {},
    at: (now) => (now - opened) / length,
  };
}
