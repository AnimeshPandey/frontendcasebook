export function debounce(fn, ms) {
  const debounced = (...args) => fn(...args);
  debounced.cancel = () => {};
  debounced.flush = () => {};
  return debounced;
}
