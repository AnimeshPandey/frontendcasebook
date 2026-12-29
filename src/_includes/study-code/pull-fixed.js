function createPull(view, load) {
  let from = null;
  let distance = 0;
  let busy = false;

  async function refresh() {
    if (busy) return;
    busy = true;
    view.error('');
    view.spinner(true);
    try {
      const items = await load();
      const { top, height } = view;
      view.add(items);
      if (top > 0) view.top = top + view.height - height;
    } catch {
      view.error('Could not refresh. Try again');
    } finally {
      busy = false;
      view.spinner(false);
    }
  }

  return {
    start(y) {
      from = view.top <= 0 ? y : null;
      distance = 0;
    },
    move(y) {
      if (from !== null) distance = y - from;
    },
    end() {
      if (from !== null && distance > 60) refresh();
      from = null;
    },
    refresh,
  };
}
