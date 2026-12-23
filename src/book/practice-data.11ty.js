module.exports = class {
  data() {
    return { pagination: { data: 'files', size: 1, alias: 'file' }, files: ['quiz', 'cards'], permalink: (d) => `/fdm/${d.file}.json`, eleventyExcludeFromCollections: true };
  }
  render({ file, fdm }) {
    const ch = Object.fromEntries(fdm.chapters.map((c) => [c.num, [c.slug, c.title, c.part, c.summary]]));
    return JSON.stringify({ chapters: ch, parts: fdm.parts, items: file === 'quiz' ? fdm.quiz : fdm.flashcards });
  }
};
