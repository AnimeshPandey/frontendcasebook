# Working on the Casebook

The repository is public to read; see [LICENSE](LICENSE) for what you may reuse. These notes are for anyone with write access, people and coding agents alike.

## Set up

Node 24, then `npm install` and `npm start` (http://localhost:8080/, rebuilds on save).

## Before you change anything

- [`PRODUCT.md`](PRODUCT.md): who the site is for and what must stay true.
- [`DESIGN.md`](DESIGN.md): colours, type, shapes, components.
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md): where each thing lives, and recipes for changes that reach every page.
- [`CASE-AUTHORING-GUIDE.md`](CASE-AUTHORING-GUIDE.md): before writing or editing a case.

## Rules the checks hold you to

- A fact lives in one file. Case facts are in `src/_data/manifest.json`; front matter must not repeat them.
- No inline styles in case pages, and no colours outside `tokens/tokens.json`. Use a component or a class.
- Counts in `npm run metrics` may only fall. When one does, record it with `npm run metrics -- --write` in the same change.
- Every case follows its blueprint in `src/_data/blueprints.json`.
- Published data (`/data/*.json`) changes with its schema in `docs/contracts/`.
- No em dashes in case prose or site copy.

## Make a change

1. Branch from `main`.
2. Run what your change touches: `npm test`, then `npm run build && npm run test:static`, then the Playwright specs for the pages you changed (`npm run test:e2e` runs all of them, about 20 minutes).
3. For a refactor, show it changes nothing: `npm run snapshot -- save` before and `compare` after.
4. Open a pull request. CI runs the full suite; `main` deploys to GitHub Pages on merge.

Look at what you changed in a browser at 375 px first, then 320 px, then desktop. Most readers are on phones.

## Content written with a model

`scripts/content/draft-case-prose.mjs` drafts, the validators check the draft, and a person reads every paragraph before `apply-case-prose.mjs` writes it. Run `npm run eval:drafts` before changing the prompt, the model or a validator.
