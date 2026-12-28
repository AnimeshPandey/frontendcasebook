// send(message) resolves when the server answers, and rejects when no answer comes.
function createOutbox(send, newId) {
  const messages = [];
  let sending = Promise.resolve();

  async function drain() {
    for (const message of messages) {
      if (message.status !== 'clock') continue;
      try {
        await send({ id: message.id, text: message.text });
      } catch {
        return; // nothing may overtake it
      }
      message.status = 'sent';
    }
  }

  // One drain at a time, in the order they were asked for.
  function flush() {
    sending = sending.then(drain);
    return sending;
  }

  return {
    messages,
    add(text) {
      messages.push({ id: newId(), text, status: 'clock' });
      return flush();
    },
    retry: flush,
  };
}
