function createSuggest(search, show, submit, later) {
  let value = '';
  let cancel = () => {};
  let request;
  let held = false;
  let waiting = null;

  async function ask(query) {
    const mine = (request = new AbortController());
    try {
      const rows = await search(query, mine.signal);
      if (mine.signal.aborted) return;
      if (held) waiting = rows;
      else show(rows);
    } catch {
      // The old list stays.
    }
  }

  return {
    input(next) {
      value = next;
      cancel();
      request?.abort();
      waiting = null;
      if (!value) return show([]);
      cancel = later(() => ask(value));
    },
    enter(composing) {
      if (!composing && value) submit(value);
    },
    hold() {
      held = true;
    },
    release() {
      held = false;
      if (waiting) show(waiting);
      waiting = null;
    },
  };
}
