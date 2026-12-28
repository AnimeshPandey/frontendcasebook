// Message ids are numbers that only grow, with gaps between them.
// env.ids are the messages already here and env.mark the last one she has read.
// env.send(id) tells the server "read up to id" and resolves once it has it.
// env.later(fn, ms) runs fn after a wait.
// view() returns { mark, unread }.
function createReads(env) {
  const ids = new Set(env.ids);
  let mark = env.mark;
  let sent = env.mark; // the furthest place the server is known to have
  let due = false;

  const schedule = () => {
    if (due) return;
    due = true;
    env.later(() => {
      due = false;
      send();
    }, 5000);
  };
  const send = () => {
    if (mark <= sent) return;
    const at = mark;
    env.send(at).then(() => {
      sent = Math.max(sent, at);
    }, schedule);
  };

  return {
    message(id) {
      ids.add(id);
    },
    seen(id, visible) {
      if (!visible || id <= mark) return;
      mark = id;
      schedule();
    },
    remote(id) {
      mark = Math.max(mark, id);
      sent = Math.max(sent, id);
    },
    leave: send,
    view() {
      return { mark, unread: [...ids].filter((id) => id > mark).length };
    },
  };
}
