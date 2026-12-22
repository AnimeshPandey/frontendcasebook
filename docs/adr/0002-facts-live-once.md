# 2. Each fact lives in one file

Status: accepted, 19 Dec 2026 (PRs 181, 182)

## Context

A case's title, track, reading time and status sat in the manifest, in its own front matter and in every page that linked to it. 260 per-case data files repeated the same defaults. Copies drifted: 8 related-case titles were stale.

## Decision

`src/_data/manifest.json` is the only home of a case's facts (title, track, readMin, principle, demoType, flagship, publishedAt, status). `src/cases/cases.11tydata.js` gives every case its layout, URL, share image and those facts; a page gets a URL only when the manifest says `live`. Related titles, counts per company and category, and reading time are worked out at build time.

The manifest stays hand-edited rather than generated from case files, because every script, the Worker and the Instagram generator already read it.

## Consequences

Retitling a case is one edit. `scaffold-case.mjs check` fails if front matter repeats a manifest fact.
