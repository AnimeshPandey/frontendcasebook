export function sum(first) {
  const from = (total) => (...args) => (args.length === 0 ? total : from(total + args[0]));
  return from(first);
}
