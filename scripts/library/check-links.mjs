#!/usr/bin/env node
// Checks every library link, follows redirects, and finds Wayback copies for dead ones.
// Usage: node scripts/library/check-links.mjs [--write] [--report=path] [--apply=report.json] [--limit=N] [--only=slug,slug]
import { readFile, writeFile } from 'node:fs/promises';
import { UA, follow, classify } from '../lib/links.mjs';

const ENTRIES = new URL('../../src/_data/library-entries.json', import.meta.url);
const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? true]; }));
const CONCURRENCY = 8;

async function wayback(url, year) {
  return (await snapshot(url, year)) || (year ? snapshot(url) : null);
}

async function snapshot(url, year) {
  try {
    const res = await fetch(`https://archive.org/wayback/available?url=${encodeURIComponent(url)}${year ? `&timestamp=${year + 1}0101` : ''}`, { headers: { 'user-agent': UA } });
    const data = await res.json();
    const snap = data?.archived_snapshots?.closest;
    return snap?.available && snap.status === '200' ? snap.url.replace(/^http:/, 'https:') : null;
  } catch {
    return null;
  }
}

const entries = JSON.parse(await readFile(ENTRIES, 'utf8'));
let targets = entries;
if (args.only) targets = entries.filter((e) => args.only.split(',').includes(e.slug));
if (args.limit) targets = targets.slice(0, Number(args.limit));

let results = [];
if (args.apply) {
  results = JSON.parse(await readFile(args.apply, 'utf8')).results;
} else {
  let next = 0;
  async function worker() {
    while (next < targets.length) {
      const entry = targets[next++];
      const r = await follow(entry.primaryUrl);
      const verdict = classify(entry.primaryUrl, r);
      results.push({ slug: entry.slug, year: entry.publishedYear, url: entry.primaryUrl, status: r.status, finalUrl: r.finalUrl, error: r.error, verdict });
      if (results.length % 50 === 0) console.error(`checked ${results.length}/${targets.length}`);
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  const known = new Map(entries.map((e) => [e.slug, e.archiveUrl]));
  for (const r of results.filter((x) => x.verdict === 'dead' || x.verdict === 'unreachable')) {
    r.archiveUrl = known.get(r.slug) || await wayback(r.url, r.year);
    if (!known.get(r.slug)) await new Promise((ok) => setTimeout(ok, 800));
  }
}

const counts = results.reduce((c, r) => ({ ...c, [r.verdict]: (c[r.verdict] || 0) + 1 }), {});
console.log(JSON.stringify(counts));

if (args.report) await writeFile(args.report, JSON.stringify({ checkedAt: new Date().toISOString(), counts, results: results.sort((a, b) => a.slug.localeCompare(b.slug)) }, null, 2) + '\n');

if (args.write) {
  const bySlug = new Map(results.map((r) => [r.slug, r]));
  let changed = 0;
  for (const e of entries) {
    const r = bySlug.get(e.slug);
    if (!r) continue;
    const before = JSON.stringify(e);
    if (r.verdict === 'moved') e.primaryUrl = r.finalUrl.includes('#') ? r.finalUrl : r.finalUrl + new URL(e.primaryUrl).hash;
    if (r.archiveUrl) e.archiveUrl = r.archiveUrl;
    else if (r.verdict !== 'unreachable') delete e.archiveUrl;
    const status = r.verdict === 'dead' ? (e.archiveUrl ? 'archived' : 'dead') : r.verdict === 'unreachable' ? 'unreachable' : null;
    if (status) e.linkStatus = status;
    else delete e.linkStatus;
    if (JSON.stringify(e) !== before) changed += 1;
  }
  await writeFile(ENTRIES, JSON.stringify(entries, null, 2) + '\n');
  console.log(`updated ${changed} entries`);
}
