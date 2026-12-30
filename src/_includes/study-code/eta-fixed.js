function createEta(env) {
  let end = 0;
  let heard = null;
  let note = '';
  let unsure = false;

  const old = () => unsure || env.now() - heard > 120000;
  const left = () => end - Math.min(env.now(), heard + 120000);

  function draw() {
    if (heard === null) return;
    env.show(Math.max(0, Math.ceil(left() / 60000)), old() ? 'stale' : note);
  }

  function update({ secondsLeft, reason }) {
    const first = heard === null;
    const moved = first ? 0 : Math.abs(secondsLeft * 1000 - left());
    note = moved >= 300000 ? reason || 'changed' : '';
    if (first || old() || moved >= 90000) end = env.now() + secondsLeft * 1000;
    heard = env.now();
    unsure = false;
    draw();
  }

  return {
    update,
    tick: draw,
    async resume() {
      unsure = true;
      draw();
      update(await env.ask());
    },
  };
}
