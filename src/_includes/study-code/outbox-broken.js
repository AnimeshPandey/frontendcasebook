// send(message) resolves when the server answers, and rejects when no answer comes.
function createOutbox(send, newId) {
  const messages = [];

  async function deliver(message) {
    message.status = 'sent';
    try {
      await send({ id: newId(), text: message.text });
    } catch {
      message.status = 'clock';
    }
  }

  return {
    messages,
    add(text) {
      const message = { text, status: 'clock' };
      messages.push(message);
      return deliver(message);
    },
    retry() {
      const waiting = messages.filter((m) => m.status === 'clock');
      return Promise.all(waiting.map(deliver));
    },
  };
}
