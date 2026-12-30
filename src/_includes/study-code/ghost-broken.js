function createSuggester(env) {
  let ghost = '';

  return {
    async typed(text) {
      ghost = '';
      env.show('');
      ghost = await env.ask(text);
      env.show(ghost);
    },
    tab() {
      env.accept(ghost);
      return true;
    },
    acceptWord() {
      env.accept(ghost);
      return true;
    },
    escape() {
      env.show('');
      return true;
    },
  };
}
