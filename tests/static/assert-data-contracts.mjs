#!/usr/bin/env node
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { deployRoot } from './deploy-root.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
const site = deployRoot();
const json = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const errors = [];

// Covers only the keywords our schemas use: type, const, pattern, required, properties, additionalProperties, items.
function check(schema, v, at) {
  const t = Array.isArray(v) ? 'array' : v === null ? 'null' : Number.isInteger(v) ? 'integer' : typeof v;
  const types = [].concat(schema.type ?? []);
  if (types.length && !types.includes(t) && !(t === 'integer' && types.includes('number'))) {
    errors.push(`${at}: is ${t}, the contract says ${types.join(' or ')}`);
    return;
  }
  if ('const' in schema && v !== schema.const) errors.push(`${at}: is ${JSON.stringify(v)}, the contract says ${schema.const}`);
  if (schema.pattern && typeof v === 'string' && !new RegExp(schema.pattern).test(v)) errors.push(`${at}: "${v}" does not match ${schema.pattern}`);
  if (t === 'object') {
    for (const k of schema.required ?? []) if (!(k in v)) errors.push(`${at}.${k}: missing`);
    for (const [k, val] of Object.entries(v)) {
      const sub = schema.properties?.[k] ?? schema.additionalProperties;
      if (sub === false) errors.push(`${at}.${k}: not in the contract`);
      else if (sub) check(sub, val, `${at}.${k}`);
    }
  }
  if (t === 'array' && schema.items) v.forEach((x, i) => check(schema.items, x, `${at}[${i}]`));
}

const files = { cases: 'data/cases.json', tracks: 'data/tracks.json', stats: 'casebook-stats.json' };
const out = {};
for (const [name, rel] of Object.entries(files)) {
  out[name] = json(path.join(site, rel));
  check(json(path.join(ROOT, 'docs/contracts', `${name}.schema.json`)), out[name], rel);
}

const live = json(path.join(ROOT, 'src/_data/manifest.json')).cases.filter((c) => c.status === 'live');
const trackIds = new Set(out.tracks.tracks.map((t) => t.id));
const liveInTracks = out.tracks.tracks.reduce((n, t) => n + t.liveCases, 0);
if (out.cases.cases.length !== live.length) errors.push(`cases.json lists ${out.cases.cases.length} cases, the manifest has ${live.length} live`);
if (liveInTracks !== live.length) errors.push(`tracks.json counts ${liveInTracks} live cases, the manifest has ${live.length}`);
if (out.stats.liveCases !== live.length) errors.push(`casebook-stats.json says ${out.stats.liveCases} live, the manifest has ${live.length}`);
out.cases.cases.filter((c) => !trackIds.has(c.track)).forEach((c) => errors.push(`${c.slug}: track "${c.track}" is not in tracks.json`));
if (json(path.join(site, 'feed.json')).version !== 'https://jsonfeed.org/version/1.1') errors.push('feed.json is not JSON Feed 1.1');

if (errors.length) {
  console.error('Public data breaks its contract (docs/contracts/):');
  errors.slice(0, 40).forEach((e) => console.error('  -', e));
  process.exit(1);
}
console.log(`OK: ${Object.keys(files).length} public data files match their schemas; ${live.length} live cases agree`);
