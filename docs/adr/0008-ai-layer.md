# 8. Drafting is validated offline; agents read through MCP

Status: accepted, 22 Dec 2026 (D4, D9, D10)

## Context

`scripts/content/draft-case-prose.mjs` already drafted chapter prose with Claude, and nothing checked the drafts before a person read them. Agents could read `llms.txt` but not query cases.

## Decision

Drafts use `claude-opus-5-5` with structured output, server-side fallbacks and effort high, and stop on a refusal or a cut-off answer. `scripts/content/lib/validate-draft.mjs` checks every draft (chapters and tones present, word budgets, junior reading grade, tones that differ, no em dashes, TODOs, Markdown, stock phrases or "true story" claims) and every check (3 or 4 options, one answer, no "all of the above", the answer not the long one). Limits sit just above the largest value on a live case.

`npm run eval:drafts` scores the pipeline on 8 live cases: known-good answers must pass and seeded faults must be caught. It runs offline in `npm test`; `--model` drafts the cases for real and is paid, so it never runs in CI.

`POST /mcp` on the API Worker is a read-only MCP server (`search_cases`, `get_case`, `get_checks`) over the site's public files. It is code and tests only until the Worker is deployed.

## Consequences

No API key in CI and no cost per pull request. Whether a wrong option is a misconception readers actually hold stays a human review; the validators only catch its structural tells.
