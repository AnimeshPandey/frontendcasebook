module.exports = class {
  data() {
    return { permalink: '/data/cases.json', eleventyExcludeFromCollections: true };
  }
  render({ site, collections }) {
    const cases = collections.liveCases.map((c) => ({
      slug: c.slug,
      title: c.title,
      track: c.track,
      url: `${site.url}${c.slug}/`,
      publishedAt: c.publishedAt || null,
    }));
    return JSON.stringify({ version: 1, cases });
  }
};
