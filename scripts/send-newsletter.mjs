#!/usr/bin/env node
/**
 * Weekly Buttondown digest: one email listing the cases that went live in the last 7 days.
 *
 * Idempotency: .newsletter-sent.json records each `${slug}:${publishedAt}` sent.
 * Env: BUTTONDOWN_API_KEY (secret), DRY_RUN=1 to print instead of sending.
 * Run by casebook-newsletter-weekly.yml.
 */

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dir = dirname(fileURLToPath(import.meta.url));
const MANIFEST = resolve(__dir, '../src/_data/manifest.json');
const SITE_JSON = resolve(__dir, '../src/_data/site.json');
const SENT_LEDGER = resolve(__dir, '../src/_data/.newsletter-sent.json');
const BUTTONDOWN_API = 'https://api.buttondown.com/v1/emails';
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function writeLedger(ledger) {
  writeFileSync(SENT_LEDGER, JSON.stringify(ledger, null, 2) + '\n', 'utf8');
}

async function sendEmail({ apiKey, subject, body }) {
  const res = await fetch(BUTTONDOWN_API, {
    method: 'POST',
    headers: {
      Authorization: `Token ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      subject,
      body,
      status: 'about_to_send',
    }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Buttondown API ${res.status}: ${text}`);
  }
  return res.json();
}

// Only the last week: the 233 cases flipped live on 12 Dec must never go out as one email.
export function pickDigest(cases, ledger, now = Date.now()) {
  return cases.filter((c) => {
    if (c.status !== 'live' || !c.publishedAt) return false;
    const at = Date.parse(c.publishedAt);
    return now - at <= WEEK_MS && at <= now && !ledger.sent[`${c.slug}:${c.publishedAt}`];
  });
}

export function buildDigest(cases, siteUrl) {
  const n = cases.length;
  const subject = n === 1 ? `New case: ${cases[0].title}` : `${n} new cases this week`;
  const items = cases.map((c) => {
    const track = (c.track ?? '').replace(/-/g, ' ');
    return [`## [${c.title}](${siteUrl}${c.slug}/)`, '', `${track} · ${c.readMin ?? 5} min read`, '', c.description ?? c.meta ?? ''].join('\n');
  });
  const body = [
    ...items.flatMap((i) => [i, '']),
    `[All cases](${siteUrl}) · [RSS feed](${siteUrl}feed.xml)`,
    '',
    'You get this because you subscribed to The Frontend Casebook. [Unsubscribe]({{ unsubscribe_url }})',
  ].join('\n');
  return { subject, body };
}

async function main() {
  const apiKey = process.env.BUTTONDOWN_API_KEY ?? '';
  const dryRun = process.env.DRY_RUN === '1';
  if (!apiKey && !dryRun) {
    console.log('BUTTONDOWN_API_KEY not set: nothing sent.');
    return;
  }
  const site = readJson(SITE_JSON);
  if (!site.newsletter?.enabled) {
    console.log('Newsletter not enabled in site.json: nothing sent.');
    return;
  }
  const ledger = existsSync(SENT_LEDGER) ? readJson(SENT_LEDGER) : { sent: {} };
  const picked = pickDigest(readJson(MANIFEST).cases ?? [], ledger);
  if (!picked.length) {
    console.log('No new cases this week.');
    return;
  }
  const siteUrl = site.url.endsWith('/') ? site.url : site.url + '/';
  const { subject, body } = buildDigest(picked, siteUrl);
  if (dryRun) {
    console.log(`[DRY RUN] ${subject}\n\n${body}`);
    return;
  }
  const result = await sendEmail({ apiKey, subject, body });
  for (const c of picked) ledger.sent[`${c.slug}:${c.publishedAt}`] = { sentAt: new Date().toISOString(), id: result.id };
  writeLedger(ledger);
  console.log(`sent ${picked.length} case(s) (id: ${result.id})`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
