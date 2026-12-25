module.exports = class {
  data() {
    return { permalink: '/data/symptoms.json', eleventyExcludeFromCollections: true };
  }
  render({ site, collections, symptoms }) {
    const cases = collections.liveCases
      .filter((c) => symptoms[c.slug])
      .map((c) => ({
        slug: c.slug,
        title: c.title,
        url: `${site.url}${c.slug}/`,
        symptoms: symptoms[c.slug].map((s) => s.text),
      }));
    return JSON.stringify({ version: 1, cases });
  }
};
