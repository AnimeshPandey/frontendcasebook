export function batch(loadMany) {
  return async function load(id) {
    const values = await loadMany([id]);
    return values.get(id);
  };
}
