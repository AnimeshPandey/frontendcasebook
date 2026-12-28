export function memoize(fn, keyOf = (args) => JSON.stringify(args)) {
  return fn;
}
