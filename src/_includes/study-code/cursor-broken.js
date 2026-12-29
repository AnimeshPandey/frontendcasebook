// createCursor(env) shows each person the other's pointer on a shared board.
// move(clientX, clientY) is my pointer moving, receive(point) is theirs
// arriving, and draw() runs every frame. env.view() returns my { scrollX,
// scrollY, zoom }, env.send(point) sends, env.paint(x, y) draws their pointer
// on my screen, env.now() is the time in ms and env.later(fn, ms) runs fn later.
function createCursor(env) {
  let theirs = null;
  return {
    move(clientX, clientY) {
      env.send({ x: clientX, y: clientY });
    },
    receive(point) {
      theirs = point;
    },
    draw() {
      if (theirs) env.paint(theirs.x, theirs.y);
    },
  };
}
