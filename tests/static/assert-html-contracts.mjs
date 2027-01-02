#!/usr/bin/env node
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
import { deployRoot } from './deploy-root.mjs';

const DEPLOY = deployRoot();
const manifest = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'src/_data/manifest.json'), 'utf8')
);

// The book's totals move with each release, so they come from the synced data.
const fdm = (name) => JSON.parse(fs.readFileSync(path.join(ROOT, `src/_data/fdm/${name}.json`), 'utf8'));
const chapters = fdm('meta').chapters;
const challengeTests = fdm('challenges').reduce((n, c) => n + c.items.reduce((m, it) => m + it.tests.length, 0), 0);
const claims = fdm('checks').chapters.reduce((n, c) => n + c.checked, 0);
const comparisons = fdm('chapters').reduce((n, c) => n + c.compares.length, 0);

const errors = [];

function assertContains(file, patterns, label) {
  const html = fs.readFileSync(file, 'utf8');
  for (const p of patterns) {
    if (typeof p === 'string') {
      if (!html.includes(p)) errors.push(`${label}: missing "${p}" in ${path.relative(DEPLOY, file)}`);
    } else if (!p.test(html)) {
      errors.push(`${label}: pattern ${p} failed in ${path.relative(DEPLOY, file)}`);
    }
  }
}

// Casebook hub (the full case list lives at /cases/)
assertContains(
  path.join(DEPLOY, 'cases/index.html'),
  [
    'data-casey-hub',
    'data-casey-greeting',
    'id="track-filter"',
    'id="hub-grid"',
    'id="hub-grid-empty"',
    'hub-progress',
    'casey-companion.js',
    'casebook-auth-core.js',
    'manifest-slug-order',
  ],
  'casebook-hub'
);

assertContains(
  path.join(DEPLOY, 'index.html'),
  ['data-bench-slot', 'data-bench-from', 'data-symptoms', 'action="/search/"', 'href="/tracks/css-layout/"', 'href="/agents/"', 'href="/checked/"'],
  'casebook-home'
);

assertContains(path.join(DEPLOY, 'errors/index.html'), ['Errors and symptoms', 'checked__row', '<code class="errors__code">'], 'errors-page');
assertContains(path.join(DEPLOY, 'resize-observer-loop/index.html'), ['You might be seeing this', 'ResizeObserver loop completed with undelivered notifications.'], 'case-symptoms');

// Hub empty must respect hidden (CSS)
const hubCss = fs.readFileSync(
  path.join(DEPLOY, 'assets/css/hub-filters.css'),
  'utf8'
);
if (!/\.hub-empty\[hidden\]/.test(hubCss) && !/hub-empty\[hidden\]/.test(hubCss)) {
  errors.push('casebook-hub: hub-empty [hidden] CSS guard missing');
}

// Sample live cases
const sampleSlugs = [
  'fetch-race-abort',
  'focus-visible-not-outline-none',
  'static-site-zero-backend',
];

for (const slug of sampleSlugs) {
  const file = path.join(DEPLOY, slug, 'index.html');
  if (!fs.existsSync(file)) {
    errors.push(`case-page: missing ${slug}`);
    continue;
  }
  assertContains(
    file,
    [
      'case-chapter',
      'data-chapter="takeaway"',
      'casey-coach',
      'case-continue',
      'data-case-continue-next',
      'casey-data',
      'case-scroll.js',
      'data-pagefind-body',
    ],
    `case-${slug}`
  );
}

// Account
assertContains(
  path.join(DEPLOY, 'account/index.html'),
  ['account-email-form', 'account-signed-in', 'casebook-auth.js'],
  'account'
);

// Library
assertContains(
  path.join(DEPLOY, 'library/index.html'),
  ['casebook-hub', 'hub-filter', /reading-card|library/],
  'library'
);

for (const [file, needles] of Object.entries({
  'book/kit/index.html': ['href="/book/kit/adr-template/"', 'href="/book/kit/0001-rendering-strategy/"'],
  'book/kit/adr-template/index.html': ['id="kit-copy"', 'data-md="/book/kit/adr-template/index.md"', 'Read the source on GitHub'],
  'book/kit/0014-devices-hold-only-what-their-user-may-read/index.html': ['ADR 0014', 'Read the source on GitHub'],
  'book/cheatsheet/index.html': ['Cheat sheet', 'href="/book/01-debounce-throttle/"'],
  'book/plan/index.html': ['id="plan-progress"', 'Week 22'],
  'book/designs/01-typeahead/index.html': ['What the demo prints', 'What the tests guarantee', 'designs/01-typeahead'],
  'book/red-flags/index.html': ['class="book-flags__chapter"', `href="/book/${chapters}-`],
  'book/challenges/index.html': ['href="/book/challenges/01-debounce-throttle/"', 'challenges.test.ts', `${challengeTests} tests`],
  'book/challenges/143-authorization-in-sync-engines/index.html': ['Hint 1: what the tests check', 'Hint 2: the test code', 'The reference solution', '<ins>+'],
  'book/checks/index.html': [`${claims.toLocaleString('en-US')} claims`, 'href="/book/checks/143-authorization-in-sync-engines/"'],
  'book/checks/01-debounce-throttle/index.html': ['What changed (10)', 'Correct as written (20)', 'Matches the demo or the code (22)'],
  'book/01-debounce-throttle/index.html': ['href="/book/challenges/01-debounce-throttle/"', 'href="/book/checks/01-debounce-throttle/"', 'href="/book/rounds/01-typeahead/"'],
  'book/index.html': [`${comparisons.toLocaleString('en-US')} comparisons under the book's models`],
  'book/comparisons/index.html': ['data-compare-filter', `${comparisons} comparisons in all`, 'href="/book/53-client-resilience-patterns/#demo-h"'],
  'book/diagrams/index.html': ['src="/fdm/diagrams/143-authorization-in-sync-engines.svg"', 'loading="lazy"'],
  'book/map/index.html': ['class="book-map__svg"', 'Leads to'],
  'book/numbers/index.html': ['id="part-26"', 'In the book\'s model:</span> interleaved 500 layouts', 'not from a field benchmark', 'href="/book/04-layout-thrashing/"'],
  'book/labs/index.html': ['id="lab-72"', 'Chromium:', 'WebKit:', 'The lab\'s code on GitHub'],
  'book/77-cross-origin-isolation/index.html': ['<strong>Browser lab:</strong>', 'href="/book/labs/#lab-77"'],
  'book/part-13/index.html': ['Part 13:', 'href="/book/42-state-taxonomy-and-ownership/"'],
  'interview/index.html': ['id="loops"', 'href="/book/rounds/01-typeahead/"'],
})) assertContains(path.join(DEPLOY, file), needles, `book-page ${file}`);
for (const [file, n] of [['book/red-flags/index.html', chapters], ['book/challenges/index.html', chapters]]) {
  const got = (fs.readFileSync(path.join(DEPLOY, file), 'utf8').match(/class="book-flags__chapter"/g) || []).length;
  if (got !== n) errors.push(`${file}: ${got} chapter sections, expected ${n}`);
}
if (!fs.existsSync(path.join(DEPLOY, 'book/kit/adr-template/index.md')) || !fs.existsSync(path.join(DEPLOY, 'book/red-flags/index.md'))) errors.push('book Markdown copies missing');

if (errors.length) {
  console.error('HTML contract failures:');
  errors.forEach((e) => console.error('  -', e));
  process.exit(1);
}
console.log('OK: HTML contracts for hub,', sampleSlugs.length, 'cases, account, library');

