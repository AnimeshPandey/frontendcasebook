const { caseHtml } = require('../lib/case-source.js');

module.exports = class {
  data() {
    return { permalink: '/data/questions.json', eleventyExcludeFromCollections: true };
  }
  async render({ liveCases, tracksProgress, fdm }) {
    const { buildBank, liveChecks } = await import('../lib/question-bank.mjs');
    const tracks = tracksProgress.map((t) => ({ id: t.track, label: t.label }));
    return JSON.stringify(buildBank({ cases: liveCases, tracks, fdm, checksFor: liveChecks(caseHtml) }));
  }
};
