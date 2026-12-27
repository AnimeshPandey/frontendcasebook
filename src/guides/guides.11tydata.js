// Every guide is src/guides/<area>/<slug>.md and lives at /guides/<area>/<slug>/.
// Markdown only: code samples may hold {{ }} or {% %}, which Nunjucks would eat.
const areas = require('../_data/guideAreas.json');

const areaOf = (data) => data.page.filePathStem.split('/')[2];
const areaTitleOf = (data) => areas.find((a) => a.id === areaOf(data))?.title;

module.exports = {
  layout: 'layouts/guide-layout.njk',
  templateEngineOverride: 'md',
  schemaType: 'TechArticle',
  navActive: 'guides',
  eleventyComputed: { area: areaOf, areaTitle: areaTitleOf },
  permalink: (data) => `/guides/${areaOf(data)}/${data.page.fileSlug}/index.html`,
};
