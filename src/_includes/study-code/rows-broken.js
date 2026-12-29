// createHome(env) returns { open() }.
// env.rows is [{ name, load() }]. load() resolves to titles, best first.
// env.popular is a list anyone can be shown. env.size is titles per row.
// env.hold(slot) keeps a row's place, env.show(slot, name, titles) draws it,
// and env.later(fn, ms) runs fn after ms.
function createHome(env) {
  return {
    async open() {
      const lists = await Promise.all(env.rows.map((row) => row.load()));
      lists.forEach((titles, slot) => env.show(slot, env.rows[slot].name, titles.slice(0, env.size)));
    },
  };
}
