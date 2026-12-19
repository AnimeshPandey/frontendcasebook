const fs = require('fs');
const path = require('path');

const entry = (data) => data.manifest.cases.find((c) => c.slug === data.slug);
const isLive = (data) => entry(data)?.status === 'live';
const FROM_MANIFEST = ['title', 'track', 'readMin', 'principle', 'demoType', 'flagship', 'publishedAt'];

module.exports = {
  layout: 'layouts/case-layout.njk',
  schemaType: 'Article',
  eleventyComputed: {
    ...Object.fromEntries(FROM_MANIFEST.map((k) => [k, (data) => entry(data)?.[k]])),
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
