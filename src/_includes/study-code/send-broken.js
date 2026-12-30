function createOutbox({ later, deliver }) {
  const cancelled = new Set();

  return {
    send(id, message, delay) {
      later(() => cancelled.has(id) || deliver(message), delay);
      return 'sent';
    },
    undo(id) {
      cancelled.add(id);
      return { status: 'cancelled', message: null };
    },
    status: () => 'sent',
  };
}
