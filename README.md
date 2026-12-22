# The Frontend Casebook

Growth.Design-style scrollable case studies for frontend engineers.  
Live at **[frontendcasebook.com](https://frontendcasebook.com/)**.

## Stack

| Layer | Choice |
|-------|--------|
| SSG | Eleventy 11 (`@11ty/eleventy ^2.0.1`) |
| CSS | Vanilla custom properties; colours from `tokens/tokens.json` |
| JS | Vanilla ES modules (no bundler, no framework) |
| Progress | `localStorage` (`casebook-companion-v1`) + hub/case UI via `casebook-progression.js` |
| Sign-in (built, not switched on) | `/account/`: email link through the Worker in `workers/api/`; hidden until `api.enabled` is true in `site.json` |
| Deploy | GitHub Actions → GitHub Pages, on every push to `main` |

## Local development

Node 24.

```bash
npm install
npm start          # http://localhost:8080/
```

## Build and test

```bash
npm run build         # outputs to _site/
npm test              # unit
npm run test:static
npm run test:e2e      # Playwright, against the built site
```

CI runs all of these on every pull request.

### Site-wide changes

`npm run metrics` prints what makes a site-wide change touch many files: inline styles in cases and demos, raw colours, facts copied between files. `test:static` fails if a count goes up, and also if it goes down without `npm run metrics -- --write`, so `tests/static/architecture-baseline.json` always states where the repo is.

To prove a refactor changes nothing visible, build before and after and compare every page:

```bash
npm run build && npm run snapshot -- save /tmp/before
# make the change
npm run build && npm run snapshot -- compare /tmp/before   # exits 1 and lists the first difference per page
```

## Product and design

[`PRODUCT.md`](PRODUCT.md) says who this is for and what must stay true. [`DESIGN.md`](DESIGN.md) has the colours, type, shapes and components. Read both before changing how a page looks.

## Content

- **`src/_data/manifest.json`** — the list of every planned case; its `stats` block has the counts. Only entries with `status: "live"` get permalinks, sitemap entries, and RSS items.
- **`src/cases/<slug>/index.njk`** — one Nunjucks file per case; uses `case-layout.njk`. Cases made with `npm run new` are `case.md` instead (Markdown with the component shortcodes)
- **`src/cases/<slug>/casey.json`** — tier-aware hints, anecdotes, and voice script for Casey
- **`src/writing/<slug>/index.md`** — a Writing post (Markdown, `article-layout.njk`). Front matter `cases: [slug, …]` lists the live cases it extends; Casey links them at the end. Asides in Casey's voice: `{% casey "tip" %}…{% endcasey %}` (`tldr` for the opening summary, `tip`, `gotcha` or `staff`). Share and Substack cover card: `python3 scripts/casey-images.py og-posts`.

## Casey mascot assets

Casey runtime uses **PNG poses** (`casey-coach.js` / `casey-hub.js`). After AI batch generation, install and resize:

```bash
./scripts/install-casey-pngs.sh
```

Legacy SVG regen (fallback): `node scripts/generate-casey-svgs.mjs`. See `src/assets/casey/STYLE-GUIDE.md`.

Finishing SVG coverage of the remaining poses, and any real Lottie/vector-animation
work, is intentionally deferred — see `src/assets/casey/ART-GENERATION-HANDOFF.md` for
the current state, researched open-source tool options, and licensing notes before
picking either up.

### Casey voice (per-case audio)

The "Listen with Casey" button (`casey-voice.js`) plays a pre-generated MP3 per case/chapter/tone from `src/assets/casey/voice/<slug>/<chapter>-<tone>.mp3`, falling back to the browser's own `speechSynthesis` if a file is missing or fails to load. The script text lives in each case's `casey.json` under `voice.sections` — see `scripts/content/README.md`'s voice-content section for the boilerplate detector, and `scripts/content/generate-voice-kokoro.py`'s docstring for how to (re)generate audio after editing that text (Kokoro, voice `af_heart`, run from a local Python venv with mlx-audio; not an npm dependency).

## Architecture decisions

- No portfolio service worker, theme.js, or recruiter scripts on case pages
- Event bus: `casebook-tone-change` and `casebook-color-change` custom DOM events
- Progressive enhancement: story chapters are readable without JS; demo shows fixed state via `hidden` + JS reveal
- WCAG 2.2 AA target; PRM via `.casebook--reduce-motion`

## Adding a new case

**Full reference: [`CASE-AUTHORING-GUIDE.md`](CASE-AUTHORING-GUIDE.md)** — the 3-tier
tone system, Casey hints vs. voice script, all three `demoType`s (including the
gotcha where even a `code-only` demo needs a real JS module or its section stays
hidden forever), ui-strip, references, chapter order/learning path, and the
pre-done quality checklist. Read that before authoring a case; this is just the
command sequence.

1. Scaffold from the case blueprint: `npm run new -- case <slug>` (uses the
   manifest entry when there is one, otherwise asks for the details)
2. Author content per the guide above (chapters, `casey.json` hints + voice +
   actions, ui-strip, references)
3. Create `src/assets/js/demos/<slug>.js` exporting `initDemo()` — required for
   **every** `demoType`, see the guide's "The demo" section
4. Validate: `npm run new -- check <slug>`
5. Build and actually look at the rendered page before considering it done —
   content/visual correctness isn't caught by tests
6. Going live is a separate, human-gated step: `confirm-publish.py` in the `ideas`
   repo schedules the case, then `.github/workflows/casebook-publish-scheduled.yml`
   flips `status` and `publishedAt` hourly once it is due; the page gets its URL from
   `status: live` alone (`src/cases/cases.11tydata.js`). Never do this as part of authoring

## Adding a case to the manifest

`src/_data/manifest.json` is edited in this repo; nothing generates it. To add a case that isn't in it yet:

```bash
npm run new -- new
```

It asks for the title, track and a few other fields, adds the entry with `status: "idea"`, updates `stats` and creates the case's files. Don't set `status: "live"` or `publishedAt` by hand: step 6 above does that.

## Coding challenges

One so far, at `/challenges/departure-board/`. It is a pilot: noindex, and linked from nowhere.

- Content lives in `src/challenges/<slug>/`: the brief, stages and hints in `challenge.json`, then `starter/`, `solutions/`, `stages/` (files for phones), `tape.js` (what happens, and when) and `tests.js`
- The runner is `src/assets/js/challenges/`. A reader's code only ever runs in a sandboxed iframe with no network. Keep all three locks: no `allow-same-origin`, no nonce in the frame's policy (an import inherits it), and `frame-src 'none'` on the page itself. `tests/e2e/challenge-runner.spec.ts` tries the ways out in three browsers
- `src/assets/vendor/` comes from `node scripts/build-vendor.mjs`. Run it after updating one of those packages

## Architecture reference

[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) says where each thing lives and how to make a change that reaches every page; [`docs/adr/`](docs/adr/) has the decisions behind it. [`CONTRIBUTING.md`](CONTRIBUTING.md) is the short version for anyone making a change.

Key contracts:
- `site.json` is the only URL source — all paths use `{{ '/path/' | url }}` (Eleventy pathPrefix-aware)
- `liveCases` collection drives permalinks, sitemap, and RSS — only `status: live` entries
- JS modules communicate via custom events (`casebook-tone-change`, `casebook-color-change`), never direct imports
- `data-asset-base` on `<html>` is the only runtime URL the JS needs

## Licence

All rights reserved: the repository is public to read, not to reuse. Short quotes with a link are welcome. See [LICENSE](LICENSE) for the parts with their own terms.
