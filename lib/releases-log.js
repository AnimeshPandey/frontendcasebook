/**
 * The Casebook's own changes, from git, with the pages each one added.
 * A case goes live by its manifest entry, often days after its file was added,
 * so a case is listed on the day it was published.
 */
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const DAY = 864e5;
const DAYS = 14;
const REPO = 'https://github.com/AnimeshPandey/frontendcasebook';
const TYPES = [
  [/^\/guides\/dsa\/[^/]+\/$/, 'Lesson'],
  [/^\/guides\/[^/]+\/[^/]+\/$/, 'Guide'],
  [/^\/drills\/[^/]+\/$/, 'Drill'],
  [/^\/studies\/[^/]+\/$/, 'Study'],
  [/^\/challenges\/[^/]+\/$/, 'Challenge'],
  [/^\/sql\/[^/]+\/$/, 'SQL set'],
  [/^\/tools\/[^/]+\/$/, 'Tool'],
];

/** `git log --name-status --format=%x01%H%x09%cI%x09%s` as one object per commit. */
function parse(out) {
  return out.split('\x01').filter(Boolean).map((block) => {
    const [head, ...files] = block.split('\n');
    const [hash, at, ...subject] = head.split('\t');
    const [, title = subject.join('\t'), number] = subject.join('\t').match(/^(.*?) \(#(\d+)\)$/) || [];
    return {
      hash,
      at: new Date(at).toISOString(),
      title,
      number: number ? Number(number) : null,
      added: files.filter((f) => f.startsWith('A\t')).map((f) => f.slice(2)),
    };
  });
}

function commits(root = path.join(__dirname, '..')) {
  try {
    return parse(execFileSync('git', ['log', '--first-parent', `--since=${DAYS} days ago`, '--name-status', '--format=%x01%H%x09%cI%x09%s'], { cwd: root, encoding: 'utf8', maxBuffer: 64e6, stdio: ['ignore', 'pipe', 'ignore'] }));
  } catch {
    return []; // no git history: the page still reads GitHub
  }
}

function log({ commits: list, pages, cases, kind, url = (u) => u, now = Date.now() }) {
  const live = new Map(cases.filter((c) => c.status === 'live' && c.publishedAt).map((c) => [`/${c.slug}/`, c]));
  const bySource = new Map(pages.filter((p) => p.url).map((p) => [p.inputPath.replace(/^\.\//, ''), p]));
  const listed = new Set();
  const near = (c, at) => Math.abs(Date.parse(c.publishedAt) - Date.parse(at)) < 2 * DAY;

  const entries = list.map((commit) => {
    const found = [];
    for (const file of commit.added) {
      const page = bySource.get(file);
      if (!page) continue;
      const published = live.get(page.url);
      if (published && !near(published, commit.at)) continue;
      const type = published ? 'Case' : TYPES.find(([re]) => re.test(page.url))?.[1];
      if (!type) continue;
      if (published) listed.add(page.url);
      found.push({ url: url(page.url), title: published?.title ?? page.data.title, type });
    }
    return {
      at: commit.at,
      project: 'frontendcasebook',
      kind: kind(commit.title, found.length),
      number: commit.number,
      title: commit.title,
      url: commit.number ? `${REPO}/pull/${commit.number}` : `${REPO}/commit/${commit.hash}`,
      pages: found,
    };
  });

  for (const [address, c] of live) {
    if (listed.has(address) || now - Date.parse(c.publishedAt) > DAYS * DAY) continue;
    entries.push({ at: new Date(c.publishedAt).toISOString(), project: 'frontendcasebook', kind: 'new', number: null, title: c.principle, url: url(address), pages: [{ url: url(address), title: c.title, type: 'Case' }] });
  }
  return entries.sort((a, b) => b.at.localeCompare(a.at));
}

module.exports = { parse, commits, log, DAYS };
