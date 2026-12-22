# 8. Agents read the Casebook through MCP

Status: accepted, 22 Dec 2026 (D4, D10). The drafting half was removed the same day.

## Context

Agents could read `llms.txt` but not query cases. A Claude API drafting pipeline (scripts, validators and an eval) was built under this record and removed on 22 Dec 2026: no API key will be available, so nothing that needs one stays in the repo. Cases are written by hand.

## Decision

`POST /mcp` on the API Worker is a read-only MCP server (`search_cases`, `get_case`, `get_checks`) over the site's public files. It is code and tests only until the Worker is deployed.

## Consequences

No API key anywhere and no cost per pull request. The drafting code is in the history before the removal commit if it is ever wanted again.
