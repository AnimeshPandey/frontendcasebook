const timers = new Map();
let nextId = 1;

export function later(fn, ms, ...args) {
  const id = nextId++;
  const due = Date.now() + ms;
  timers.set(id, setInterval(() => {
    if (Date.now() < due) return;
    cancel(id);
    fn(...args);
  }, 4));
  return id;
}

export function cancel(id) {
  clearInterval(timers.get(id));
  timers.delete(id);
}
