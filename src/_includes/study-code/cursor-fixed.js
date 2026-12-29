// createCursor(env) shows each person the other's pointer on a shared board.
// move(clientX, clientY) is my pointer moving, receive(point) is theirs
// arriving, and draw() runs every frame. env.view() returns my { scrollX,
// scrollY, zoom }, env.send(point) sends, env.paint(x, y) draws their pointer
// on my screen, env.now() is the time in ms and env.later(fn, ms) runs fn later.
function createCursor(env) {
  const GAP = 100;
  let pending = null;
  let sentAt = -Infinity;
  let queued = false;
  let from = null;
  let to = null;
  let receivedAt = 0;

  function flush() {
    queued = false;
    sentAt = env.now();
    env.send(pending);
  }

  function shown() {
    const t = Math.min(1, (env.now() - receivedAt) / GAP);
    return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
  }

  return {
    move(clientX, clientY) {
      const { scrollX, scrollY, zoom } = env.view();
      pending = { x: scrollX + clientX / zoom, y: scrollY + clientY / zoom };
      if (queued) return;
      const wait = sentAt + GAP - env.now();
      if (wait <= 0) flush();
      else {
        queued = true;
        env.later(flush, wait);
      }
    },
    receive(point) {
      from = to ? shown() : point;
      to = point;
      receivedAt = env.now();
    },
    draw() {
      if (!to) return;
      const { x, y } = shown();
      const { scrollX, scrollY, zoom } = env.view();
      env.paint((x - scrollX) * zoom, (y - scrollY) * zoom);
    },
  };
}
