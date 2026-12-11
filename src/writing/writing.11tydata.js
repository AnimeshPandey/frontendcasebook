module.exports = {
  layout: 'layouts/article-layout.njk',
  schemaType: 'BlogPosting',
  navActive: 'writing',
  eleventyComputed: {
    slug: (d) => `writing/${d.page.fileSlug}`,
    publishedAt: (d) => d.page.date.toISOString(),
  },
};
