function createWall(env) {
  const items = [];
  const spots = new Map();
  let columns = env.columns;
  let width = env.width;
  let bottoms = Array(columns).fill(0);

  function put(item) {
    const low = Math.min(...bottoms);
    const column = bottoms.findIndex((b) => b - low <= env.tie);
    const height = Math.round((width * item.height) / item.width);
    const top = bottoms[column];
    bottoms[column] = top + height + env.gap;
    spots.set(item.id, { column, top, height });
    env.place(item.id, column, top, height);
  }

  return {
    add(more) {
      items.push(...more);
      more.forEach(put);
    },
    resize(nextColumns, nextWidth) {
      const y = env.scrollTop();
      const first = items.find((i) => {
        const s = spots.get(i.id);
        return s.top + s.height > y;
      });
      const before = first && spots.get(first.id);
      const through = first ? Math.max(0, y - before.top) / before.height : 0;
      const above = first ? Math.max(0, before.top - y) : 0;
      columns = nextColumns;
      width = nextWidth;
      bottoms = Array(columns).fill(0);
      items.forEach(put);
      if (!first) return;
      const after = spots.get(first.id);
      env.scrollTo(Math.max(0, Math.round(after.top - above + through * after.height)));
    },
  };
}
