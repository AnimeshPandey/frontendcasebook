// Message ids are numbers that only grow, with gaps between them.
// env.ids are the messages already here and env.mark the last one she has read.
// env.send(id) tells the server "read up to id" and resolves once it has it.
// env.later(fn, ms) runs fn after a wait.
// view() returns { mark, unread }.
function createReads(env) {
  let mark = env.mark;
  let unread = env.ids.filter((id) => id > mark).length;
  return {
    message(id) {
      unread += 1;
    },
    seen(id, visible) {
      mark = id;
      unread = Math.max(0, unread - 1);
      env.send(id);
    },
    remote(id) {
      mark = id;
    },
    leave() {},
    view() {
      return { mark, unread };
    },
  };
}
