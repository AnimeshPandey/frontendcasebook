function createUpload({ server, store, chunk }) {
  return async function upload(file) {
    const key = JSON.stringify([file.name, file.size, file.lastModified]);
    try {
      let session = store.get(key);
      let have = 0;
      if (session) {
        try {
          have = await server.ask(session);
        } catch (error) {
          if (error.status !== 404) throw error;
          session = null;
        }
      }
      if (!session) {
        session = await server.start();
        store.set(key, session);
      }
      while (have < file.size) {
        have = await server.send(session, have, file.slice(have, have + chunk));
      }
      store.delete(key);
      return 'done';
    } catch {
      return 'paused';
    }
  };
}
