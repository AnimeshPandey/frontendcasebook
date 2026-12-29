function createRow(films, view) {
  function draw(picks) {
    view.render(films.map((film) => ({ id: film.id, src: picks[film.id], alt: 'Poster' })));
  }

  return {
    picked(picks) {
      draw(picks);
    },
    revisit() {},
    cacheControl(path) {
      return 'public, max-age=3600';
    },
  };
}
