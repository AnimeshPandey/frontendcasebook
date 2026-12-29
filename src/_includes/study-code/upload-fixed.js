function createComposer(server) {
  let post = null;
  const shared = () => post !== null && post.caption !== null;

  const publish = () => {
    if (post.id === null || post.caption === null) return;
    server.publish(post.id, post.caption);
    post = null;
  };

  const send = (mine) => {
    mine.failed = false;
    mine.request = server.upload(mine.photo, (error, id) => {
      if (mine !== post) {
        if (!error) server.remove(id);
        return;
      }
      mine.failed = !!error;
      if (error) return;
      mine.id = id;
      publish();
    });
  };

  const drop = () => {
    const old = post;
    post = null;
    if (!old) return;
    old.request.abort();
    if (old.id !== null) server.remove(old.id);
  };

  return {
    pick(photo) {
      if (shared()) return;
      drop();
      post = { photo, id: null, caption: null };
      send(post);
    },
    share(caption) {
      if (!post || shared()) return;
      post.caption = caption;
      publish();
    },
    close() {
      if (!shared()) drop();
    },
    online() {
      if (post?.failed) send(post);
    },
  };
}
