export function debounce(fn, ms) {
  let timer;
  let pending;
  const run = () => {
    clearTimeout(timer);
    const call = pending;
    pending = undefined;
    call?.();
  };
  function debounced(...args) {
    pending = () => fn.apply(this, args);
    clearTimeout(timer);
    timer = setTimeout(run, ms);
  }
  debounced.flush = run;
  debounced.cancel = () => {
    clearTimeout(timer);
    pending = undefined;
  };
  return debounced;
}
