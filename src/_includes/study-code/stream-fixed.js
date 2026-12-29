function createAnswer(view) {
  const decoder = new TextDecoder();
  let text = '';
  let over = false;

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

  function end(status) {
    if (over) return;
    over = true;
    text += decoder.decode();
    draw(status);
  }

  return {
    chunk(bytes) {
      if (over) return;
      text += decoder.decode(bytes, { stream: true });
      draw('writing');
    },
    final(reason) {
      end(reason === 'max_tokens' ? 'cut' : 'complete');
    },
    close() {
      end('cut');
    },
    stop() {
      if (over) return;
      view.cancel();
      end('stopped');
    },
  };
}
