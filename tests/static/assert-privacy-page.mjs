#!/usr/bin/env node
// /privacy/ must name every browser storage key the site writes and every outside host a page sends to.
import { existsSync, readFileSync, readdirSync } from 'fs';
import path from 'path';
import { deployRoot } from './deploy-root.mjs';

const DEPLOY = deployRoot();
const page = readFileSync(path.join(DEPLOY, 'privacy/index.html'), 'utf8');
// Values of *_KEY constants that are not storage keys.
const NOT_KEYS = new Set(['hub-onboarding-tour']);
// Account keys are written only once sign-in is switched on.
if (!JSON.parse(readFileSync(new URL('../../src/_data/site.json', import.meta.url))).api.enabled) ['casebook-auth-v1', 'casebook-sync-v1'].forEach((k) => NOT_KEYS.add(k));

const files = (dir, ext) => readdirSync(dir, { recursive: true }).filter((f) => ext.test(f)).map((f) => path.join(dir, f));
const read = (f) => readFileSync(f, 'utf8');

const keys = new Set();
const addKeys = (src) => {
  for (const m of src.matchAll(/(?:local|session)Storage\.(?:get|set|remove)Item\(\s*['"`]([^'"`$]+)['"`]/g)) keys.add(m[1]);
  for (const m of src.matchAll(/\b[A-Z_]*KEY\s*=\s*['"]([a-z][a-z0-9:-]*)['"]/g)) keys.add(m[1]);
  // Cache Storage names and versioned keys, e.g. the service worker's caches.
  for (const m of src.matchAll(/['"](casebook-[a-z0-9-]+-v\d+)['"]/g)) keys.add(m[1]);
};
files(path.join(DEPLOY, 'assets'), /\.m?js$/).forEach((f) => addKeys(read(f)));
if (existsSync(path.join(DEPLOY, 'sw.js'))) addKeys(read(path.join(DEPLOY, 'sw.js')));

const hosts = new Set();
for (const f of files(DEPLOY, /\.html$/)) {
  const html = read(f).replace(/<(pre|code|textarea)\b[\s\S]*?<\/\1>/g, '');
  // JSON data blocks never run, so code quoted in them writes nothing.
  for (const s of html.matchAll(/<script(?![^>]*\b(?:src=|type="application\/(?:ld\+)?json"))[^>]*>([\s\S]*?)<\/script>/g)) {
    addKeys(s[1]);
    for (const m of s[1].matchAll(/\.src\s*=\s*['"]https?:\/\/([^/'"]+)/g)) if (m[1] !== 'frontendcasebook.com') hosts.add(m[1]);
  }
  for (const m of html.matchAll(/<(?:script|iframe|img|source|video|audio|embed|object|form)\b[^>]*?\b(?:src|action|data|poster)\s*=\s*["']?https?:\/\/([^/"'\s>]+)/g)) {
    if (m[1] !== 'frontendcasebook.com') hosts.add(m[1]);
  }
}

// Every key the page lists as progress must go in the progress file, or it is lost on a new device.
const progressList = page.match(/<ul data-progress-keys>([\s\S]*?)<\/ul>/);
const progressKeys = progressList ? [...progressList[1].matchAll(/<li><code>([^<]+)<\/code>/g)].map((m) => m[1]) : [];
const exportList = read(path.join(DEPLOY, 'assets/js/casey-companion-prefs.js')).match(/\bEXPORT_KEYS\s*=\s*\[([^\]]*)\]/);
const exported = new Set(exportList ? [...exportList[1].matchAll(/['"]([^'"]+)['"]/g)].map((m) => m[1]) : []);

const has = (s) => page.includes(s);
const missing = [
  ...[...keys].filter((k) => !NOT_KEYS.has(k) && !has(`<code>${k}</code>`)).map((k) => `storage key ${k}`),
  ...[...hosts].filter((h) => !has(h.split('.').slice(-2).join('.'))).map((h) => `outside host ${h}`),
  ...(progressKeys.length ? [] : ['the list of progress keys, <ul data-progress-keys>']),
  ...(exportList ? [] : ['EXPORT_KEYS, read from assets/js/casey-companion-prefs.js']),
  ...progressKeys.filter((k) => exportList && !exported.has(k)).map((k) => `progress key ${k}: listed as progress but not in EXPORT_KEYS, so a saved progress file leaves it out`),
];

if (missing.length) {
  console.error('/privacy/ must name everything the site stores or sends. Missing:');
  missing.forEach((m) => console.error('  ', m));
  process.exit(1);
}
console.log(`OK: /privacy/ names all ${[...keys].filter((k) => !NOT_KEYS.has(k)).length} storage keys and ${hosts.size} outside host(s), and the progress file carries all ${progressKeys.length} it lists as progress`);
