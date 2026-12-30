function createSuggester(env) {
  let text = '';
  let from = '';
  let full = '';
  let request;
  let cancel = () => {};

  const rest = () => full.slice(text.length - from.length);
  const holds = () => full !== '' && text.startsWith(from) && full.startsWith(text.slice(from.length)) && rest() !== '';

  function drop() {
    cancel();
    request?.abort();
    full = '';
    env.show('');
  }

  async function ask() {
    const asked = text;
    const mine = (request = new AbortController());
    let reply;
    try {
      reply = await env.ask(asked, mine.signal);
    } catch {
      return;
    }
    if (mine.signal.aborted) return;
    from = asked;
    full = reply;
    env.show(rest());
  }

  return {
    typed(now) {
      text = now;
      if (holds()) return env.show(rest());
      drop();
      cancel = env.later(ask, 150);
    },
    tab() {
      if (!holds()) return false;
      env.accept(rest());
      return true;
    },
    acceptWord() {
      if (!holds()) return false;
      env.accept(rest().match(/^\s*(\w+|[^\w\s]+|)/)[0]);
      return true;
    },
    escape() {
      const showing = holds();
      drop();
      return showing;
    },
  };
}
