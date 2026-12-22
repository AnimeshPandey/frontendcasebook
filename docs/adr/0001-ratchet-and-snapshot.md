# 1. Counts that only go down, and a page-by-page diff

Status: accepted, 19 Dec 2026 (PR 180)

## Context

Site-wide changes were expensive because the same thing lived in hundreds of files: 966 inline styles in case pages, 3,302 in demos, 217 raw colours in stylesheets, facts copied between files. Refactors were checked by eye.

## Decision

`npm run metrics` counts what makes a change touch many files. `tests/static/assert-architecture-ratchet.mjs` fails when a count rises, and also when one falls without `npm run metrics -- --write`, so `tests/static/architecture-baseline.json` always says where the repository is.

`npm run snapshot -- save|compare <dir>` diffs every built text file, so a refactor can show it changes nothing it doesn't name.

## Consequences

Every later phase reports its proof as a snapshot diff or a computed-style comparison, and its effect as a count that fell. Two builds of one commit match exactly (the search index's unread `generatedAt` was removed for that).
