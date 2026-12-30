function createWall(env) {
  const items = [];
  let columns = env.columns;

  function draw() {
    const bottoms = Array(columns).fill(0);
    items.forEach((item, n) => {
      const column = Math.floor((n * columns) / items.length);
      const height = item.loadedHeight || 0;
      env.place(item.id, column, bottoms[column], height);
      bottoms[column] += height + env.gap;
    });
  }

  return {
    add(more) {
      items.push(...more);
      draw();
    },
    resize(nextColumns) {
      columns = nextColumns;
      draw();
    },
  };
}
