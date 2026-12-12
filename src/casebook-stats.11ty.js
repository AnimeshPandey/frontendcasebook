module.exports = class {
  data() {
    return { permalink: '/casebook-stats.json', eleventyExcludeFromCollections: true };
  }
  render({ hubFacets, hubLiveCases }) {
    const categories = {};
    for (const c of hubFacets.categories || []) categories[c.id] = { label: c.label, count: c.totalCount ?? c.count };
    return JSON.stringify({ liveCases: hubLiveCases.cases.length, categories });
  }
};
