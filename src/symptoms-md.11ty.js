module.exports = class {
  data() {
    return { permalink: '/symptoms.md', eleventyExcludeFromCollections: true };
  }
  render({ site, collections, symptoms }) {
    const lines = collections.liveCases
      .filter((c) => symptoms[c.slug])
      .map((c) => `- [${c.title}](${site.url}${c.slug}/): ${symptoms[c.slug].map((s) => s.text).join('; ')}`);
    return `# What each Frontend Casebook case looks like from the outside\n\nOne line per live case: its title, linked to its page, then the symptoms people report.\n\n${lines.join('\n')}\n`;
  }
};
