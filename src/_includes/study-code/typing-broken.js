// env.send(typing) tells the others whether you are typing.
// env.show(text) draws the line under the chat; '' removes it.
// env.after(ms, fn) runs fn later and returns a function that cancels it.
// env.now() is the time in ms.
function createTyping(env) {
  const typers = new Set();
  const draw = () => env.show(typers.size ? `${[...typers].join(', ')} typing…` : '');
  return {
    onInput(text) {
      env.send(true);
    },
    onSend() {},
    onSignal(name, typing) {
      if (typing) typers.add(name);
      else typers.delete(name);
      draw();
    },
    onMessage(name) {},
  };
}
