function createUpload({ server, store, chunk }) {
  return async function upload(file) {
    const session = await server.start();
    let sent = 0;
    while (sent < file.size) {
      await server.send(session, sent, file.slice(sent, sent + chunk));
      sent += chunk;
    }
    return 'done';
  };
}
