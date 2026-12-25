#!/usr/bin/env node
// Usage: node scripts/check-case-sources.mjs [--out=report.md] [--write] [--data=web-features-data.json] [--skip-links] [--limit=N]
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { follow, classify } from './lib/links.mjs';
import { MENTION, plain, statusFor, checkClaim, webFeatures } from './lib/support-claims.mjs';
export { MENTION, statusFor, checkClaim };
const root = new URL('../', import.meta.url);
const n = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
const SITE = 'https://frontendcasebook.com';

export const sourcePath = (slug) => `src/cases/${slug}/index.njk`;

export function caseText(slug) {
  const p = new URL(sourcePath(slug), root);
  if (!existsSync(p)) return null;
  return plain(readFileSync(p, 'utf8'));
}

export function referenceLinks(refs) {
  const links = new Map();
  for (const [slug, tones] of Object.entries(refs)) {
    for (const html of Object.values(tones).flat()) {
      for (const m of String(html).matchAll(/href="(https?:[^"]+)"/g)) {
        const url = m[1].replace(/&amp;/g, '&');
        if (!links.has(url)) links.set(url, new Set());
        links.get(url).add(slug);
      }
    }
  }
  return links;
}


async function checkLinks(links, limit) {
  const urls = [...links.keys()].slice(0, limit || undefined);
  const results = [];
  let next = 0;
  async function worker() {
    while (next < urls.length) {
      const url = urls[next++];
      const r = await follow(url);
      results.push({ url, status: r.status, finalUrl: r.finalUrl, error: r.error, verdict: classify(url, r) });
    }
  }
  await Promise.all(Array.from({ length: 8 }, worker));
  return results.sort((a, b) => a.url.localeCompare(b.url));
}

export function movedTo(url, finalUrl) {
  const from = new URL(url);
  const to = new URL(finalUrl);
  if (!from.search) to.search = '';
  if (!to.hash) to.hash = from.hash;
  const rfc = to.hostname === 'www.rfc-editor.org' && to.pathname.match(/^\/info\/(rfc\d+)\/?$/);
  return rfc ? `https://www.rfc-editor.org/rfc/${rfc[1]}.html${to.hash}` : to.href;
}

async function writeMoves(moved) {
  const file = new URL('src/_data/mvp-references.json', root);
  let text = await readFile(file, 'utf8');
  const attr = (u) => `href=\\"${u.replace(/&/g, '&amp;')}\\"`;
  for (const r of moved) text = text.replaceAll(attr(r.url), attr(movedTo(r.url, r.finalUrl)));
  await writeFile(file, text);
}

async function main() {
  const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? true]; }));
  const manifest = JSON.parse(await readFile(new URL('src/_data/manifest.json', root), 'utf8'));
  const cases = new Map(manifest.cases.map((c) => [c.slug, c]));
  const caseLink = (slug) => {
    const c = cases.get(slug);
    const where = `\`${sourcePath(slug)}\``;
    return c?.status === 'live' ? `[${c.title}](${SITE}/${slug}/) (${where})` : `${c?.title || slug}, not live yet (${where})`;
  };

  const { claims } = JSON.parse(await readFile(new URL('lib/support-claims.json', root), 'utf8'));
  const { version, data } = await webFeatures(args.data);
  const claimRows = { changed: [], refresh: [], gone: [] };
  for (const claim of claims) {
    if (!caseText(claim.case)?.includes(claim.quote)) { claimRows.gone.push(`- ${caseLink(claim.case)}: "${claim.quote}"`); continue; }
    const { verdict, notes } = checkClaim(claim, data);
    if (verdict !== 'ok') claimRows[verdict].push(`- ${caseLink(claim.case)}: "${claim.quote}" (\`${claim.feature || claim.key}\`). ${notes.join(' ')}`);
  }

  const links = referenceLinks(JSON.parse(await readFile(new URL('src/_data/mvp-references.json', root), 'utf8')));
  const linkResults = args['skip-links'] ? [] : await checkLinks(links, Number(args.limit) || 0);
  const inCases = (url) => [...links.get(url)].map(caseLink).join('; ');
  const by = (v) => linkResults.filter((r) => r.verdict === v);
  const dead = by('dead').map((r) => `- ${r.url} (${r.finalUrl !== r.url ? `goes to ${r.finalUrl}` : r.status || r.error}), in ${inCases(r.url)}`);
  const moved = by('moved').map((r) => `- ${r.url} now goes to ${r.finalUrl}, in ${inCases(r.url)}`);
  const unchecked = [...by('blocked'), ...by('unreachable'), ...by('paywalled')].map((r) => `- ${r.url} (${r.status || r.error})`);

  const sections = [
    ['Broken links', dead],
    ['Moved links', moved],
    ['Support claims that no longer match', claimRows.changed],
    ['Claim text no longer in the case (update `lib/support-claims.json`)', claimRows.gone],
    ['Claims still true that could say more', claimRows.refresh],
    ['Links the check could not read (blocked, timed out or paywalled)', unchecked],
  ];
  const findings = dead.length + moved.length + claimRows.changed.length + claimRows.gone.length;
  const counts = { links: linkResults.length, ok: by('ok').length, dead: dead.length, moved: moved.length, unchecked: unchecked.length, claims: claims.length, changed: claimRows.changed.length, gone: claimRows.gone.length, refresh: claimRows.refresh.length, findings };
  const body = [
    `The weekly check read ${linkResults.length} reference links from \`src/_data/mvp-references.json\` and compared ${claims.length} browser-support claims from \`lib/support-claims.json\` with web-features ${version}.`,
    '',
    `${n(findings, 'thing', 'things')} to fix: ${n(dead.length, 'broken link')}, ${n(moved.length, 'moved link')}, ${n(claimRows.changed.length, 'claim')} that no longer match and ${n(claimRows.gone.length, 'claim')} whose text left the case.`,
    ...sections.filter(([, rows]) => rows.length).flatMap(([title, rows]) => ['', `## ${title} (${rows.length})`, '', ...rows]),
  ].join('\n') + '\n';
  if (args.out) await writeFile(args.out, body);
  if (args.write) await writeMoves(by('moved'));
  console.log(JSON.stringify(counts));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main();
