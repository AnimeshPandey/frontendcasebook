function createMap(fetchTile, draw) {
  const kept = new Map();
  const loading = new Map();
  let inView = new Set();

  async function load(key) {
    const control = new AbortController();
    loading.set(key, control);
    try {
      const tile = await fetchTile(key, control.signal);
      kept.set(key, tile);
      if (inView.has(key)) draw(key, tile);
    } catch {
      // Asked again the next time it is looked at.
    } finally {
      if (loading.get(key) === control) loading.delete(key);
    }
  }

  return {
    look(keys) {
      inView = new Set(keys);
      for (const [key, control] of loading) {
        if (inView.has(key)) continue;
        control.abort();
        loading.delete(key);
      }
      for (const key of keys) {
        if (kept.has(key)) {
          draw(key, kept.get(key));
          continue;
        }
        const [z, x, y] = key.split('/').map(Number);
        const parent = kept.get(`${z - 1}/${x >> 1}/${y >> 1}`);
        if (parent) draw(key, parent, true);
        if (!loading.has(key)) load(key);
      }
    },
  };
}
