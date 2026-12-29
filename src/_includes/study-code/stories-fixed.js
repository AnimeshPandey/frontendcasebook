function createClock(length, opened) {
  let done = 0;
  let since = null;
  let loaded = false;
  const stops = new Set();
  const change = (now, update) => {
    if (since !== null) done += now - since;
    update();
    since = loaded && stops.size === 0 ? now : null;
  };
  return {
    ready: (now) => change(now, () => { loaded = true; }),
    stop: (why, now) => change(now, () => stops.add(why)),
    go: (why, now) => change(now, () => stops.delete(why)),
    at: (now) => Math.min(1, (done + (since === null ? 0 : now - since)) / length),
  };
}
