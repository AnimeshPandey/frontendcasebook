function createRow(films, view) {
  let newest = {};
  let drawn = false;

  function draw() {
    drawn = true;
    view.render(
      films.map((film) => ({
        id: film.id,
        src: newest[film.id] || film.stock || '/art/default.jpg',
        alt: film.name,
        width: 200,
        height: 300,
      })),
    );
  }

  return {
    picked(picks) {
      newest = { ...newest, ...picks };
      if (!drawn) draw();
    },
    revisit: draw,
    cacheControl(path) {
      return path.startsWith('/art/') ? 'public, max-age=31536000, immutable' : 'private, no-cache';
    },
  };
}
