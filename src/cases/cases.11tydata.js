const fs = require('fs');
const path = require('path');

const isLive = (data) => data.manifest.cases.some((c) => c.slug === data.slug && c.status === 'live');

module.exports = {
  layout: 'layouts/case-layout.njk',
  schemaType: 'Article',
  eleventyComputed: {
    // The manifest's status is the only switch: no case gets a URL before it is live.
    permalink: (data) => (isLive(data) ? `/${data.slug}/index.html` : false),
    ogImage: (data) => `https://frontendcasebook.com/brand/cases/${data.slug}-og.png`,
    caseyData: (data) => {
      try {
        return JSON.parse(fs.readFileSync(path.join(path.dirname(data.page.inputPath), 'casey.json'), 'utf8'));
      } catch {
        return {};
      }
    },
  },
};
