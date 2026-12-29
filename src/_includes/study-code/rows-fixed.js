// createHome(env) returns { open() }.
// env.rows is [{ name, load() }]. load() resolves to titles, best first.
// env.popular is a list anyone can be shown. env.size is titles per row.
// env.hold(slot) keeps a row's place, env.show(slot, name, titles) draws it,
// and env.later(fn, ms) runs fn after ms.
function createHome(env) {
  return {
    open() {
      const used = new Set();
      function take(list) {
        const picked = [...new Set(list)].filter((title) => !used.has(title)).slice(0, env.size);
        picked.forEach((title) => used.add(title));
        return picked;
      }
      env.rows.forEach((row, slot) => {
        env.hold(slot);
        let done = false;
        function draw(titles) {
          if (done) return;
          done = true;
          const own = take(titles);
          if (own.length) env.show(slot, row.name, own);
          else env.show(slot, 'Popular now', take(env.popular));
        }
        row.load().then(draw, () => draw([]));
        env.later(() => draw([]), 2000);
      });
    },
  };
}
