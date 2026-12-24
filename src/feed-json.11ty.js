module.exports = class {
  data() {
    return { permalink: '/feed.json', eleventyExcludeFromCollections: true };
  }
  render({ site, collections, changelog }) {
    const author = { name: site.author.name, url: site.author.url };
    const posts = collections.writing.map((p) => ({
      id: `${site.url}${p.data.slug}/`,
      url: `${site.url}${p.data.slug}/`,
      title: p.data.title,
      summary: p.data.description,
      content_html: p.content.replaceAll('src="/', `src="${site.origin}/`),
      date_published: p.date.toISOString(),
      image: p.data.ogImage,
      tags: ['Writing', ...(p.data.tags || [])],
    }));
    const cases = collections.liveCases.map((c) => ({
      id: `${site.url}${c.slug}/`,
      url: `${site.url}${c.slug}/`,
      title: c.title,
      summary: c.principle,
      content_text: `${c.principle}. An interactive case study with a broken and fixed demo.`,
      date_published: c.publishedAt,
      image: `${site.origin}/brand/cases/${c.slug}-og.png`,
      tags: [c.track].filter(Boolean),
    }));
    const features = (changelog || []).filter((e) => e.type === 'feature' && e.slug).map((e) => ({
      id: `${site.url}${e.slug}/#${e.date}`,
      url: `${site.url}${e.slug}/`,
      title: e.title,
      content_text: e.title,
      date_published: `${e.date}T00:00:00Z`,
      tags: ['New on the Casebook'],
    }));
    return JSON.stringify({
      version: 'https://jsonfeed.org/version/1.1',
      title: site.name,
      home_page_url: site.url,
      feed_url: `${site.url}feed.json`,
      description: site.subtitle,
      icon: `${site.origin}/brand/casey-icon-512.png`,
      language: 'en',
      authors: [author],
      items: [...posts, ...cases, ...features].sort((a, b) => String(b.date_published || '').localeCompare(String(a.date_published || ''))),
    });
  }
};
