export function createStore() {
  const values = new Map();
  const listeners = new Map();
  const tell = (key, value, previous) => {
    for (const listener of [...(listeners.get(key) ?? [])]) listener(value, previous);
  };
  return {
    get: (key) => values.get(key),
    set(key, value) {
      const previous = values.get(key);
      if (values.has(key) && Object.is(previous, value)) return;
      values.set(key, value);
      tell(key, value, previous);
    },
    delete(key) {
      if (!values.has(key)) return;
      const previous = values.get(key);
      values.delete(key);
      tell(key, undefined, previous);
    },
    subscribe(key, listener) {
      if (!listeners.has(key)) listeners.set(key, new Set());
      listeners.get(key).add(listener);
      return () => listeners.get(key).delete(listener);
    },
  };
}
