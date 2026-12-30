function createSuggest(search, show, submit, later) {
  let value = '';

  return {
    input(next) {
      value = next;
      show([]);
      search(value).then(show);
    },
    enter() {
      submit(value);
    },
    hold() {},
    release() {},
  };
}
