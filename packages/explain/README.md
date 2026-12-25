# @frontendcasebook/explain

One command for the files frontend audits and builds produce. It reads each file, says what is wrong in plain English, gives the fix, and links the [Frontend Casebook](https://frontendcasebook.com/) case that shows the bug and the fix running.

On a Lighthouse 13 report (first three of its findings):

```text
$ npx @frontendcasebook/explain lighthouse-13.json
Lighthouse 13.9.0, mobile, http://127.0.0.1:8799/: Performance 60, Accessibility 31, Best Practices 96, SEO 82, Agentic Browsing 50

  ✗ Render-blocking requests (Est savings of 5,320 ms)
    Requests are blocking the page’s initial render, which may delay LCP. Deferring or inlining can move these network requests out of the critical path.
    Case: https://frontendcasebook.com/critical-css-myth/

  ✗ Use efficient cache lifetimes (Est savings of 1,967 KiB)
    A long cache lifetime can speed up repeat visits to your page. Learn more about caching.
    Case: https://frontendcasebook.com/cache-control-static/

  ✗ LCP request discovery
    Optimize LCP by making the LCP image discoverable from the HTML immediately, and avoiding lazy-loading
    Case: https://frontendcasebook.com/lcp-not-hero-image/
```

```sh
npx @frontendcasebook/explain report.json
npx @frontendcasebook/explain stats.json --budget 150 --fail-on big-chunk,duplicate
npx @frontendcasebook/explain --url https://example.com
```

| File | How to get it | What it looks for |
| --- | --- | --- |
| Lighthouse JSON (12, 13) | `lighthouse <url> --output json` | Failing audits and insights, scores per category |
| axe results, one page or many | `axe.run()` output, `@axe-core/cli --save` | Violations by rule, with counts and impact |
| HAR | DevTools > Network > Save all as HAR | Chunk 404s, keys in URLs, cache and validator gaps, uncompressed text, big JS, slow responses, preflights, cookies in the file |
| Response headers | `curl -sI <url>`, or `--url` | CSP, cookie and security-header problems |
| Bundle stats | webpack `--json`, rollup-plugin-visualizer raw data, esbuild `metafile` | Chunks over the budget, catch-all vendor chunks, duplicate packages, whole libraries from one import, unused files |
| Chrome trace (`.json` or `.json.gz`) | DevTools > Performance > Save profile | Slow interactions, long tasks, third-party scripts, forced reflows, LCP, layout shifts |
| Logs (text, JSON lines, gzip) | Anything | Repeated errors grouped, known browser errors linked to their case, in Chromium, Firefox or Safari wording |

The format is detected from the content.

## Options

- `--budget <kb>`: the chunk size limit for bundle stats (default 200).
- `--fail-on <ids>`: exit 1 when a finding matches. Use `any`, or ids such as `big-chunk` or `har:chunk-404`. Notes, such as "this HAR contains cookies", never fail.
- `--json`: print the results as JSON for other tools.
- `--url <url>`: fetch one URL's response headers with a HEAD request and check them. You can repeat it.
- `--forbid <patterns>` and `--budget-eager <kb>`: see Bundle guard below. These fail the build without `--fail-on`.

Exit codes: 0 means nothing fails, 1 means a finding matched `--fail-on` or the bundle guard, and 2 means a file could not be read.

## Bundle guard

Fail the build when something that must never ship reaches production, such as a mock service worker, axe-core, devtools or test fixtures, or when the first page load gets too heavy. Each failure names the import chain that pulled the module in.

```sh
npx @frontendcasebook/explain stats.json --forbid msw,@axe-core/*,**/__mocks__/** --budget-eager 150
```

Or inside the build, with no stats file:

```js
// vite.config.js (or rollup.config.js)
import { bundleGuard } from '@frontendcasebook/explain/vite';

export default {
  plugins: [bundleGuard({ forbid: ['msw', '@axe-core/*', '**/__mocks__/**'], eagerKb: 150 })],
};
```

```
msw is in the build (3 modules)
  Imported through: src/main.tsx → src/app.tsx → src/mocks/browser.ts → msw/lib/browser/index.mjs
```

- **Patterns:** a bare name (`msw`) or scoped wildcard (`@axe-core/*`) matches that package in `node_modules`. Anything else with a `/` is a path glob.
- **What counts:** only modules that still have code in a chunk after tree-shaking.
- **The budget:** `eagerKb` is the gzip size of the entry chunks plus the chunks they import statically. Lazy chunks don't count.
- **Tested with:** Rollup 5.2 and Rolldown 1.6, which Vite 8 uses.

## In code

```js
import { explainFile } from '@frontendcasebook/explain';
const { kind, summary, findings } = explainFile('report.json');
```

Each finding has `tool`, `id`, `level` (`fix` or `note`), `title`, `why`, and where known `fix`, `detail`, `items` and `case` (a URL).

### One error, three wordings

The same bug reads differently in each browser engine, so error trackers split it into separate groups. `identify` maps one message to its case and lists how the other engines word it:

```js
import { identify } from '@frontendcasebook/explain';
identify("TypeError: undefined is not an object (evaluating 'items.map')");
// { slug: 'paste-error-without-learning', engine: 'Safari',
//   also: [{ browser: 'Chromium', text: "Cannot read properties of … (reading '…')" },
//          { browser: 'Firefox', text: "can't access property …, … is …" }], source, sourceUrl, case }
```

It knows 12 errors, each with the engine source of its wording (V8, SpiderMonkey, JavaScriptCore), and returns `null` for anything else. Log findings carry the same `engine` and `also` fields.

## Privacy

Everything runs on your machine. The only network request is the `--url` HEAD request you ask for. HAR files hold cookies and tokens, so strip them before you share one.

## Safety and support

- No runtime dependencies, so installing it adds one package.
- From 0.1.1, each release is published by `.github/workflows/publish-explain.yml` from a tag named `explain-v<version>`, through npm trusted publishing with provenance: the npm page shows the commit and workflow it was built from, and no token is stored.
- Report a security problem privately through the [security policy](https://github.com/AnimeshPandey/frontendcasebook/security/policy). Anything else: [open an issue](https://github.com/AnimeshPandey/frontendcasebook/issues).

The same code runs the browser tools at [frontendcasebook.com/tools](https://frontendcasebook.com/tools/).

MIT licence. The cases it links to are © Animesh Pandey.
