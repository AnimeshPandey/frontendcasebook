function createComposer(server) {
  let id = null;
  let caption = null;
  return {
    pick(photo) {
      server.upload(photo, (error, done) => {
        if (error) return;
        id = done;
        if (caption !== null) server.publish(id, caption);
      });
    },
    share(text) {
      caption = text;
      if (id) server.publish(id, caption);
    },
    close() {
      caption = null;
    },
    online() {},
  };
}
