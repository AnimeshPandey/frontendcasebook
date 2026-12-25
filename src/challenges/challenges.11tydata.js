const { loadChallenge } = require('../../lib/challenges');

module.exports = {
  layout: 'layouts/challenge-layout.njk',
  navActive: 'challenges',
  eleventyExcludeFromCollections: true,
  eleventyComputed: {
    challenge: (data) => loadChallenge(data.page.fileSlug),
    permalink: (data) => `/challenges/${data.page.fileSlug}/`,
  },
};
