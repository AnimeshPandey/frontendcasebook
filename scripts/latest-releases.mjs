// Usage: node scripts/latest-releases.mjs <built site folder>
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const site = process.argv[2];
const { PROJECTS, searchUrl, latest } = await import(pathToFileURL(resolve(site, 'assets/js/releases.mjs')));
const token = process.env.GITHUB_TOKEN;

try {
  const casebook = PROJECTS.filter((p) => p.includes('casebook'));
  const res = await fetch(searchUrl(casebook, 1), token ? { headers: { authorization: `Bearer ${token}` } } : {});
  if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
  const items = latest((await res.json()).items);
  if (!items.length) throw new Error('GitHub returned no merged changes');
  await writeFile(resolve(site, 'releases/latest.json'), JSON.stringify({ items }));
  console.log(`release news: ${items.length} changes, newest ${items[0].at}`);
} catch (error) {
  // The site still deploys; the note just stays quiet.
  console.warn(`release news skipped: ${error.message}`);
}
