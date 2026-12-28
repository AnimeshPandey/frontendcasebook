export function curry(fn, count = fn.length) {
  return function collect(...args) {
    if (args.length >= count) return fn.apply(this, args);
    return function (...more) {
      return collect.apply(this, [...args, ...more]);
    };
  };
}
