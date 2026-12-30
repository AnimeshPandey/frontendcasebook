function createEta(env) {
  let arriveAt = 0;

  function draw() {
    env.show(Math.ceil((arriveAt - env.wall()) / 60000), '');
  }

  return {
    update(estimate) {
      arriveAt = estimate.arriveAt;
      draw();
    },
    tick: draw,
    resume() {},
  };
}
