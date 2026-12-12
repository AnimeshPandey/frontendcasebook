#!/usr/bin/env node
// Checks every library link, follows redirects, and finds Wayback copies for dead ones.
// Usage: node scripts/library/check-links.mjs [--write] [--report=path] [--apply=report.json] [--limit=N] [--only=slug,slug]
import { readFile, writeFile } from 'node:fs/promises';

const ENTRIES = new URL('../../src/_data/library-entries.json', import.meta.url);
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36';
const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? true]; }));
const CONCURRENCY = 8;
const TIMEOUT = 20000;
const BLOCKED = new Set([401, 403, 405, 406, 429, 451, 503, 999]);

async function request(url, method) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT);
  try {
    const res = await fetch(url, { method, redirect: 'manual', signal: ctrl.signal, headers: { 'user-agent': UA, accept: 'text/html,*/*;q=0.8', 'accept-language': 'en' } });
    const body = method === 'GET' && res.status === 200 ? (await res.text()).slice(0, 400000) : '';
    return { status: res.status, location: res.headers.get('location'), body };
  } finally {
    clearTimeout(timer);
  }
}

async function follow(url) {
  let current = url;
  for (let hop = 0; hop < 8; hop++) {
    let res;
    try {
      res = await request(current, 'GET');
    } catch (err) {
      return { status: 0, finalUrl: current, error: err.cause?.code || err.name };
    }
    if (res.status >= 300 && res.status < 400 && res.location) {
      current = new URL(res.location, current).href;
      continue;
    }
    return { status: res.status, finalUrl: current, body: res.body };
  }
  return { status: 0, finalUrl: current, error: 'TOO_MANY_REDIRECTS' };
}

const norm = (u) => { const x = new URL(u); return `${x.hostname.replace(/^www\./, '')}${x.pathname.replace(/\/+$/, '')}`; };
const words = (u) => new Set(new URL(u).pathname.toLowerCase().replace(/\.html?$/, '').split(/[^a-z0-9]+/).filter((t) => t.length > 2 && !/^\d+$/.test(t)));
const SOFT_404 = /page not found|not found|404|doesn.t exist/i;
const title = (body) => (body.match(/<title[^>]*>([^<]*)/i) || [])[1] || '';

function keepsArticle(from, to) {
  if (/(^|\.)youtu\.be$/.test(new URL(from).hostname)) return to.includes(new URL(from).pathname.slice(1));
  if (/(^|\/)(sign-?in|login|auth)(\/|$)/i.test(new URL(to).pathname)) return false;
  const a = words(from);
  const b = words(to);
  if (!a.size) return true;
  return [...a].filter((t) => b.has(t)).length / a.size >= 0.5;
}

function classify(entry, r) {
  if (r.status === 0) return /ENOTFOUND|EAI_AGAIN|ECONNREFUSED|CERT|ERR_TLS/.test(r.error || '') ? 'dead' : 'unreachable';
  const from = new URL(entry.primaryUrl);
  const to = new URL(r.finalUrl);
  if (r.status === 404 || r.status === 410) return 'dead';
  if (to.pathname === '/' && from.pathname.length > 1) return 'dead';
  if (BLOCKED.has(r.status) || r.status >= 500) return 'blocked';
  if (r.status !== 200) return 'unreachable';
  if (SOFT_404.test(title(r.body || ''))) return 'dead';
  if (/member-only story/i.test(r.body || '')) return 'paywalled';
  if (norm(entry.primaryUrl) === norm(r.finalUrl)) return 'ok';
  if (!keepsArticle(entry.primaryUrl, r.finalUrl)) return 'dead';
  return /(^|\.)youtu\.be$/.test(from.hostname) ? 'ok' : 'moved';
}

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
      const verdict = classify(entry, r);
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
