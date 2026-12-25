const { loadChallenge, loadLadder } = require('../../../lib/challenges');

module.exports = {
  layout: 'layouts/casebook-layout.njk',
  eleventyComputed: {
    challenge: () => loadChallenge('departure-board'),
    ladder: () => loadLadder('departure-board'),
    permalink: () => '/challenges/departure-board/practice/',
  },
};
