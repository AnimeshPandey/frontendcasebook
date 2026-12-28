export function listenTo(target) {
  const calls = [];
  const watched = new Proxy(target, {
    get(object, name) {
      const value = Reflect.get(object, name, object);
      if (typeof value !== 'function') return value;
      return (...args) => {
        calls.push({ name, args });
        return value.apply(object, args);
      };
    },
    set: (object, name, value) => Reflect.set(object, name, value, object),
  });
  return { watched, calls };
}
