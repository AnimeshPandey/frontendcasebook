// Post ids are numbers, newest highest.
// env.fetch({ after, offset }) resolves with up to 10 ids, newest first:
//   after is the id to carry on below, or offset how many to skip.
// env.store.get() and env.store.set(value) survive leaving the feed.
// view() returns { rows: the ids in the page, top: the id at the top of the
// screen, pending: how many new posts are waiting to be shown }.
function createFeed(env) {
  let posts = [];
  let top = null;
  return {
    async open() {
      posts = await env.fetch({ offset: 0 });
      top = posts[0];
    },
    async more() {
      posts = posts.concat(await env.fetch({ offset: posts.length }));
    },
    scrolled(id) {
      top = id;
    },
    arrived(ids) {
      posts = [...ids, ...posts];
      top = posts[0];
    },
    showNew() {},
    view() {
      return { rows: posts, top, pending: 0 };
    },
  };
}
