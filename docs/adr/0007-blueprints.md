# 7. Page types have blueprints

Status: accepted, 22 Dec 2026 (D3)

## Context

All 260 manifest entries repeated the same nine-item `chapters` list, which nothing rendered. Adding a section to every case meant a codemod.

## Decision

`src/_data/blueprints.json` names each page type's blocks in order: case, article, challenge and book chapter. `npm run new -- case <slug>` writes a new case as `case.md` from the case blueprint (with `casey.json`), and `tests/static/assert-blueprints.mjs` checks every case page against it. A case that departs on purpose is listed under `exceptions` with the reason. There is no visual editor; `npm start` is the live preview.

## Consequences

New cases start in the right order and stay in it. For the 260 existing `index.njk` pages the blueprint is a check, not a template: moving a section on all of them is still a codemod, and the blueprint plus the check make it a safe one.
