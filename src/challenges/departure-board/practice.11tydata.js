const { loadChallenge, loadPractice } = require('../../../lib/challenges');

module.exports = {
  layout: 'layouts/casebook-layout.njk',
  eleventyComputed: {
    challenge: () => loadChallenge('departure-board'),
    ladder: () => loadPractice('challenges/departure-board/practice'),
    permalink: () => '/challenges/departure-board/practice/',
  },
};
