export function watchTimeouts(scope) {
  const { setTimeout: set, clearTimeout: clear } = scope;
  const ids = new Set();
  scope.setTimeout = (fn, ms, ...args) => {
    const id = set.call(scope, () => {
      ids.delete(id);
      fn(...args);
    }, ms);
    ids.add(id);
    return id;
  };
  scope.clearTimeout = (id) => {
    ids.delete(id);
    clear.call(scope, id);
  };
  return {
    pending: () => ids.size,
    clearAll() {
      for (const id of ids) clear.call(scope, id);
      ids.clear();
    },
    restore() {
      scope.setTimeout = set;
      scope.clearTimeout = clear;
    },
  };
}
