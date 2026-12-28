// Post ids are numbers, newest highest.
// env.fetch({ after, offset }) resolves with up to 10 ids, newest first:
//   after is the id to carry on below, or offset how many to skip.
// env.store.get() and env.store.set(value) survive leaving the feed.
// view() returns { rows: the ids in the page, top: the id at the top of the
// screen, pending: how many new posts are waiting to be shown }.
function createFeed(env) {
  const NEAR = 10;
  let posts = [];
  let waiting = [];
  let top = null;
  let loading = null;
  const save = () => env.store.set({ posts, waiting, top });
  // New ids go to the waiting list, each one once.
  const add = (ids) => {
    const held = new Set([...waiting, ...posts]);
    waiting = [...ids.filter((id) => !held.has(id) && !(id < posts[0])), ...waiting];
    save();
  };

  return {
    async open() {
      const saved = env.store.get();
      if (saved) {
        ({ posts, waiting, top } = saved);
        // Look for newer posts without making the reader wait.
        env.fetch({ offset: 0 }).then(add, () => {});
      } else {
        posts = await env.fetch({ offset: 0 });
        top = posts[0];
        save();
      }
    },
    more() {
      loading ??= env.fetch({ after: posts.at(-1) })
        .then((next) => {
          posts = [...posts, ...next];
          save();
        })
        .finally(() => {
          loading = null;
        });
      return loading;
    },
    scrolled(id) {
      top = id;
      save();
    },
    arrived: add,
    showNew() {
      if (!waiting.length) return;
      posts = [...waiting, ...posts];
      waiting = [];
      top = posts[0];
      save();
    },
    view() {
      const i = posts.indexOf(top);
      return { rows: posts.slice(Math.max(0, i - NEAR), i + NEAR), top, pending: waiting.length };
    },
  };
}
