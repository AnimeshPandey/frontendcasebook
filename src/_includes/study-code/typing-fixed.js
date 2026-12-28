// env.send(typing) tells the others whether you are typing.
// env.show(text) draws the line under the chat; '' removes it.
// env.after(ms, fn) runs fn later and returns a function that cancels it.
// env.now() is the time in ms.
function createTyping(env) {
  const GAP = 3000;
  const IDLE = 5000;
  const LIFE = 10000;
  const typers = new Map();
  let sentAt = -Infinity;
  let idle = () => {};

  const stop = () => {
    idle();
    if (sentAt === -Infinity) return;
    sentAt = -Infinity;
    env.send(false);
  };
  const draw = () => {
    const names = [...typers.keys()];
    if (names.length > 2) env.show('Several people are typing…');
    else if (names.length) env.show(`${names.join(' and ')} ${names.length > 1 ? 'are' : 'is'} typing…`);
    else env.show('');
  };
  const drop = (name) => {
    typers.get(name)?.();
    if (typers.delete(name)) draw();
  };

  return {
    onInput(text) {
      if (!text) return stop();
      if (env.now() - sentAt >= GAP) {
        sentAt = env.now();
        env.send(true);
      }
      idle();
      idle = env.after(IDLE, stop);
    },
    onSend() {
      idle();
      sentAt = -Infinity;
    },
    onSignal(name, typing) {
      if (!typing) return drop(name);
      typers.get(name)?.();
      typers.set(name, env.after(LIFE, () => drop(name)));
      draw();
    },
    onMessage: drop,
  };
}
