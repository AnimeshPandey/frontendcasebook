function createMap(fetchTile, draw) {
  return {
    look(keys) {
      for (const key of keys) {
        fetchTile(key).then((tile) => draw(key, tile)).catch(() => {});
      }
    },
  };
}
