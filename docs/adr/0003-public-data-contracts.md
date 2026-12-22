# 3. Other sites read published JSON, not copies

Status: accepted, 19 Dec 2026 (PR 184; portfolio PR 172)

## Context

The portfolio kept its own list of track names and case counts, and they drifted from the Casebook's.

## Decision

The build publishes `/data/cases.json` and `/data/tracks.json`, each with a `version`, and a JSON Schema for them and for `/casebook-stats.json` in `docs/contracts/`. `tests/static/assert-data-contracts.mjs` checks the built files against the schemas. Adding a field is safe; renaming or removing one needs a new `version` and the old file kept until readers move.

## Consequences

anmshpndy.com reads the two files at build time and has no track map of its own. To change a track's name, change `TRACK_LABEL_OVERRIDES` in `.eleventy.js`; both sites follow. The MCP server (ADR 7) reads the same files.
