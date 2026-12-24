module.exports = class {
  data() {
    return { permalink: '/data/tracks.json', eleventyExcludeFromCollections: true };
  }
  render({ site, tracksProgress }) {
    const tracks = tracksProgress.map((t) => ({
      id: t.track,
      label: t.label,
      url: `${site.url}cases/?track=${t.track}`,
      ...(t.live ? { pathUrl: `${site.url}tracks/${t.track}/` } : {}),
      liveCases: t.live,
      plannedCases: t.total,
    }));
    return JSON.stringify({ version: 1, tracks });
  }
};
