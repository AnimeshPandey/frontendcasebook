function createEta(env) {
  let end = 0;
  let heard = null;
  let note = '';

  function draw() {
    const quiet = env.now() - heard > 120000;
    const at = quiet ? heard + 120000 : env.now();
    env.show(Math.max(0, Math.ceil((end - at) / 60000)), quiet ? 'stale' : note);
  }

  function update({ secondsLeft, reason }) {
    const next = env.now() + secondsLeft * 1000;
    const moved = heard === null ? null : Math.abs(next - end);
    note = moved >= 300000 ? reason || 'changed' : '';
    if (moved === null || moved >= 90000) end = next;
    heard = env.now();
    draw();
  }

  return {
    update,
    tick: draw,
    async resume() {
      update(await env.ask());
    },
  };
}
