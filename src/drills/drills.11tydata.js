// Every drill is src/drills/<slug>/index.md, with the code it runs in files/.
module.exports = {
  layout: 'layouts/drill-layout.njk',
  templateEngineOverride: 'njk,md',
  navActive: 'challenges',
  schemaType: 'LearningResource',
  practice: true,
  permalink: (data) => `/drills/${data.page.fileSlug}/index.html`,
};
