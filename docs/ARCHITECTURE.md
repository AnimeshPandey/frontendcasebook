# Architecture

How the Casebook is put together, and how to make a change that reaches every page. The reasons behind each part are in [`adr/`](adr/).

```
tokens/tokens.json ─► generated CSS ─► components (page + demo) ─► blueprints ─► pages
manifest.json + case files ─► build-time facts ─────────────────────────────┘─► /data/*.json ─► portfolio, feeds, llms.txt, MCP
```

## Where things live

| What | File | Decision |
|---|---|---|
| A case's facts: title, track, status, reading time, publish date | `src/_data/manifest.json` | [ADR 2](adr/0002-facts-live-once.md) |
| Defaults for every case: layout, URL, share image | `src/cases/cases.11tydata.js` | [ADR 2](adr/0002-facts-live-once.md) |
| A case's prose | `src/cases/<slug>/index.njk`, or `case.md` for cases made with `npm run new` | [ADR 5](adr/0005-page-components.md) |
| Chapter order for each page type | `src/_data/blueprints.json` | [ADR 7](adr/0007-blueprints.md) |
| Colours for every theme | `tokens/tokens.json` → `src/assets/css/generated/tokens.css` | [ADR 4](adr/0004-colours-are-tokens.md) |
| Page components (chapter, tone, code, compare, check, demo shell…) | `lib/components.js`, `src/assets/css/case-components.css` | [ADR 5](adr/0005-page-components.md) |
| Shared demo pieces | `src/assets/css/demo-kit.css`, `src/assets/js/demos/kit/kit.js` | [ADR 6](adr/0006-demo-kit.md) |
| Reading a case's source as HTML (build steps, checks, scripts) | `lib/case-source.js` | [ADR 5](adr/0005-page-components.md) |
| Published data for other sites | `src/data-cases.11ty.js` and friends, schemas in `docs/contracts/` | [ADR 3](adr/0003-public-data-contracts.md) |
| Drafting, validators and evals | `scripts/content/` | [ADR 8](adr/0008-ai-layer.md) |
| Sign-in API and MCP server | `workers/api/` | [ADR 8](adr/0008-ai-layer.md) |
| Counts that may only fall | `npm run metrics`, `tests/static/architecture-baseline.json` | [ADR 1](adr/0001-ratchet-and-snapshot.md) |

Every component is on `/styleguide/` (unlisted) with extreme data. Look there first after changing one.

## Recipes

Each recipe ends with the command that proves it worked. All of them were run once from a fresh clone.

### Restyle every code block, compare panel or demo shell in the cases

1. Edit the rule in `src/assets/css/case-components.css` (`.case-code`, `.case-compare`), or the markup in `lib/components.js` (`demo`).
2. `npm run build`, then look at `/styleguide/` and two cases at 375 px and 1440 px.
3. `npx playwright test -c tests/playwright.config.ts layout.spec casebook-a11y -g styleguide` checks the style guide for overflow and for accessibility in every theme.

### Change a colour

1. Edit its value in `tokens/tokens.json`. A theme's text and surface colours are in that theme's group; shared accents are in `ref`.
2. `npm test` fails if a text pair drops below its contrast target; `/accessibility/` shows the new measurements after `npm run build`.

Never write a colour into a stylesheet: `npm run test:static` fails on it.

### Add a theme

1. Add a group to `tokens/tokens.json`, copying an existing theme's shape, with its own `selector` and `label`.
2. Add its name to `THEMES` in `lib/tokens.js`, to `partials/theme-options.njk`, to the list in the boot script at the top of `layouts/casebook-layout.njk`, and to `LABELS` in `public/assets/theme.js` (and `DARK` there for a dark theme). The page falls back to the system theme for any name `theme.js` doesn't know.
3. `npm test`, then `npx playwright test -c tests/playwright.config.ts casebook-theme-colours casebook-a11y`. The e2e checks read `THEMES`, so they cover the new theme without edits.

### Retitle a case, or change its track or reading time

1. Edit the entry in `src/_data/manifest.json`. Nothing else holds these facts.
2. `npm run build && npm run test:static`. Related-case links, hub counts and `/data/cases.json` pick it up.

To change how a track's name is written (on both sites), add the word to `TRACK_LABEL_OVERRIDES` in `.eleventy.js`.

### Add a case

1. `npm run new -- case <slug>` (asks for the details when the manifest has no entry yet). It writes `src/cases/<slug>/case.md` in blueprint order and `casey.json`, all copy marked `TODO(<slug>)`.
2. Map the case to a term under `cases` in `src/_data/casebook-glossary.json`. The build stops for any manifest case without one.
3. Optionally draft the prose: `node scripts/content/draft-case-prose.mjs --slug=<slug>` (needs `ANTHROPIC_API_KEY`), read every paragraph with `review-case-prose.mjs`, then `apply-case-prose.mjs`.
4. Write `src/assets/js/demos/<slug>.js`: export `initDemo(root)`, wire it with `wireToggleDemo` from `_demo-utils.js`, and use the kit classes (`dk-btn`, `dk-btn--primary`, `dk-ok`, `dk-bad`, `dk-warn`, `dk-mt-*`) instead of inline styles.
5. `npm run new -- check <slug>` until it passes (no TODO left, voice and hint slots written, glossary term set), then `npm start` and look at the page.
6. To publish, set `"status": "scheduled"` and `scheduledPublishAt` in its manifest entry. The daily job runs `node scripts/flip-scheduled-live.mjs`, which makes it live and updates `hub-live-cases.json` and `tests/fixtures/live-slugs.json`.
7. `npm test`, `npm run build && npm run test:static`, then `npx playwright test -c tests/playwright.config.ts -g <slug>` and `PAGES=/<slug>/ npx playwright test -c tests/playwright.config.ts casebook-a11y`.

[`CASE-AUTHORING-GUIDE.md`](../CASE-AUTHORING-GUIDE.md) has the writing rules.

### Add or move a section on every case

1. Change the case blueprint in `src/_data/blueprints.json`. New cases follow it from then on.
2. The 260 `index.njk` pages are hand-written, so move their sections with a script, then run `node tests/static/assert-blueprints.mjs` until it passes.

### Change every demo button or status colour

1. Edit `.dk-btn` or `.dk-ok`, `.dk-bad`, `.dk-warn` in `src/assets/css/demo-kit.css`. This reaches the 147 demos moved to the kit so far; the rest still style their own.
2. `npx playwright test -c tests/playwright.config.ts casebook-all-live casebook-demo-marks`.

### Add a field to the public data

1. Add it in the template (`src/data-cases.11ty.js` for `/data/cases.json`) and to its schema in `docs/contracts/` in the same change. Never rename or remove a field without a new `version` (see [`docs/contracts/README.md`](contracts/README.md)).
2. `npm run build && npm run test:static`.

### Change the drafting prompt, model or a validator

1. `npm run eval:drafts` before and after. Known-good answers must still pass and every seeded fault must still be caught; `-- --write` records the scores.
2. A real drafting run on the eval set is `npm run eval:drafts -- --model`. It is paid: run it yourself, never in CI.

### Prove a refactor changes nothing

```bash
npm run build && npm run snapshot -- save /tmp/before
# make the change
npm run build && npm run snapshot -- compare /tmp/before
```

Then `npm run metrics`; when a count falls, `npm run metrics -- --write` records it.
