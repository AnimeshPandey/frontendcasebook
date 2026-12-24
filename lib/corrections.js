const { execFileSync } = require('child_process');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const PATHS = ['src/cases', 'src/_data/mvp-references.json'];
const IS_CORRECTION = /\b(correct(s|ed)?|fact[- ]check|dead links|moved reference links)\b/i;

function parseLog(text) {
  return String(text).split('\n').filter(Boolean).map((line) => {
    const [hash, date, raw] = line.split('\t');
    const pr = Number((raw.match(/\(#(\d+)\)\s*$/) || [])[1]) || null;
    const s = raw.replace(/\s*\(#\d+\)\s*$/, '').replace(/^[a-z]+(\([^)]*\))?:\s*/i, '');
    return { hash, date, pr, subject: s.charAt(0).toUpperCase() + s.slice(1), raw };
  }).filter((c) => IS_CORRECTION.test(c.raw)).map(({ raw, ...c }) => c);
}

const git = (args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });

// Empty without git history; CI checks out with fetch-depth 0.
function gitCorrections() {
  let log;
  try { log = git(['log', '--format=%H%x09%cs%x09%s', '--', ...PATHS]); } catch (e) { return []; }
  return parseLog(log).map((c) => {
    const files = git(['show', '--name-only', '--format=', c.hash, '--', 'src/cases']).split('\n');
    return { ...c, slugs: [...new Set(files.map((f) => (f.match(/^src\/cases\/([^/]+)\//) || [])[1]).filter(Boolean))] };
  });
}

function fromChecks(list, checks) {
  return list.map(({ slug, date }) => {
    const rec = checks.find((c) => c.slug === slug && c.date === date);
    if (!rec) throw new Error(`corrections.json: ${slug} on ${date} has no check record in checks.json`);
    return rec;
  });
}

function lastChecked(checks) {
  const out = {};
  for (const c of checks) if (!out[c.slug] || c.date > out[c.slug]) out[c.slug] = c.date;
  return out;
}

module.exports = { parseLog, gitCorrections, fromChecks, lastChecked };
