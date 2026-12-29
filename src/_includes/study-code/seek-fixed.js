function createPreview(env) {
  const asked = new Set();
  const have = new Set();
  let at = null;

  // The last second belongs to the last tile, not to a tile after it.
  const inside = (time) => Math.min(time, env.duration - 1);

  function picture(time) {
    const sheet = Math.floor(inside(time) / 120);
    if (have.has(sheet)) return { time, from: sheet, tile: Math.floor(inside(time) / 10) % 12 };
    if (have.has('all')) return { time, from: 'all', tile: Math.floor(inside(time) / 40) };
    return { time, from: null };
  }

  function want(name) {
    if (asked.has(name)) return;
    asked.add(name);
    env.load(name).then(() => {
      have.add(name);
      // Draw where the finger is now, not where it was when we asked.
      if (at !== null) env.show(picture(at));
    }, () => asked.delete(name));
  }

  return {
    move(time) {
      at = time;
      want('all');
      want(Math.floor(inside(time) / 120));
      env.show(picture(time));
    },
    release() {
      if (at === null) return;
      env.seek(at);
      at = null;
      env.show(null);
    },
  };
}
