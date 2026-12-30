/* /data/interview/<area>.json: the answers, fetched only for the areas a session draws on. */
const areas = require('./_data/guideAreas.json');
const { byGuide } = require('../lib/guide-questions.js');

module.exports = class {
  data() {
    return {
      pagination: { data: 'interviewAreas', size: 1, alias: 'area' },
      interviewAreas: areas.map((a) => a.id),
      eleventyImport: { collections: ['guides'] },
      permalink: (data) => `/data/interview/${data.area}.json`,
      eleventyExcludeFromCollections: true,
    };
  }

  render({ collections, area }) {
    return JSON.stringify(byGuide(collections.guides).filter((g) => g.area === area));
  }
};
