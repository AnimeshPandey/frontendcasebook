export function every(fn, ms) {
  let id;
  const run = () => {
    id = setTimeout(run, ms);
    fn();
  };
  id = setTimeout(run, ms);
  return () => clearTimeout(id);
}
