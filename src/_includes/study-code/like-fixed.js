function createLike(send, show, { liked, others }) {
  let want = liked;
  let saved = liked;
  let busy = false;
  let unsure = false;
  let taps = 0;
  const draw = () => show({ liked: want, count: others + (want ? 1 : 0) });

  async function sync() {
    if (busy || (want === saved && !unsure)) return;
    busy = true;
    const sending = want;
    const tapped = taps;
    try {
      await send(sending);
      saved = sending;
      unsure = false;
    } catch {
      // Not confirmed: after a newer tap, send again even if unchanged.
      unsure = taps !== tapped;
      if (!unsure) {
        want = saved;
        draw();
      }
    }
    busy = false;
    sync();
  }

  const set = (next) => {
    want = next;
    taps += 1;
    draw();
    sync();
  };

  return {
    tap: () => set(!want),
    doubleTap: () => {
      if (!want) set(true);
    },
    reload(post) {
      others = post.count - (post.liked ? 1 : 0);
      if (!busy) {
        want = saved = post.liked;
        unsure = false;
      }
      draw();
    },
  };
}
