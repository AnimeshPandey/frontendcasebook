function createPull(view, load) {
  let from = 0;
  let distance = 0;

  async function refresh() {
    view.spinner(true);
    const items = await load().catch(() => null);
    if (!items) return;
    view.add(items);
    view.spinner(false);
  }

  return {
    start(y) {
      from = y;
      distance = 0;
    },
    move(y) {
      distance = Math.max(distance, y - from);
    },
    end() {
      if (distance > 60) refresh();
    },
    refresh,
  };
}
