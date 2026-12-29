function createAnswer(view) {
  const decoder = new TextDecoder();
  let text = '';
  let complete = false;
  let stopped = false;

  // Every other piece between fence lines is code.
  const blocks = () =>
    text
      .split(/^```.*$/m)
      .map((part, i, all) => ({ code: i % 2 === 1, text: part.replace(/^\n|\n$/g, ''), open: i % 2 === 1 && i === all.length - 1 }))
      .filter((block) => block.text);

  function draw(status) {
    const follow = view.atBottom();
    view.render(blocks(), status);
    if (follow) view.follow();
  }

  return {
    chunk(bytes) {
      if (stopped) return;
      text += decoder.decode(bytes, { stream: true });
      draw('writing');
    },
    final() {
      if (stopped) return;
      complete = true;
      draw('complete');
    },
    close() {
      if (!stopped && !complete) draw('cut');
    },
    stop() {
      if (stopped || complete) return;
      stopped = true;
      view.cancel();
      draw('stopped');
    },
  };
}
