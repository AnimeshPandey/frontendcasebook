/**
 * Casey's voice ships only for live cases. A scheduled case has no page to play
 * it on yet, and the hourly publish job starts a fresh build when it goes live,
 * so its audio arrives with its page. casey-voice.js falls back to the browser's
 * own speech if a file is missing.
 */
const { liveCases } = require('./case-navigation');

const live = new Set(liveCases.map((c) => c.slug));
const VOICE_DIR = /^casey\/voice\/([^/]+)/;

/* A filter for the src/assets passthrough copy. recursive-copy calls it with
 * each file and folder path relative to src/assets, with forward slashes. */
function keepAsset(relativePath) {
  const m = VOICE_DIR.exec(relativePath);
  return !m || live.has(m[1]);
}

module.exports = { keepAsset };
