function createAnswer(view) {
  let text = '';

  function draw(status) {
    view.render([{ code: false, text, open: false }], status);
    view.follow();
  }

  return {
    chunk(bytes) {
      text += new TextDecoder().decode(bytes);
      draw('writing');
    },
    final() {},
    close() {
      draw('complete');
    },
    stop() {},
  };
}
