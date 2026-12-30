const RETRY = 5000;

function createOutbox({ later, deliver }) {
  const mail = new Map();

  function attempt(id) {
    const item = mail.get(id);
    if (item.status !== 'waiting') return;
    if (deliver(item.message)) item.status = 'sent';
    else later(() => attempt(id), RETRY);
  }

  return {
    send(id, message, delay) {
      if (!mail.has(id)) {
        mail.set(id, { message, status: 'waiting' });
        later(() => attempt(id), delay);
      }
      return mail.get(id).status;
    },
    undo(id) {
      const item = mail.get(id) ?? { message: null };
      if (item.status !== 'sent') item.status = 'cancelled';
      mail.set(id, item);
      return { status: item.status, message: item.status === 'cancelled' ? item.message : null };
    },
    status: (id) => mail.get(id)?.status ?? 'unknown',
  };
}
