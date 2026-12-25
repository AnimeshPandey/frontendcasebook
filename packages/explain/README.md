# @frontendcasebook/explain

One command for the files frontend audits and builds produce. It reads each file, says what is wrong in plain English, gives the fix, and links the [Frontend Casebook](https://frontendcasebook.com/) case that shows the bug and the fix running.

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
| Logs (text, JSON lines, gzip) | Anything | Repeated errors grouped, known browser errors linked to their case |

The format is detected from the content.

## Options

- `--budget <kb>`: the chunk size limit for bundle stats (default 200).
- `--fail-on <ids>`: exit 1 when a finding matches. Use `any`, or ids such as `big-chunk` or `har:chunk-404`. Notes, such as "this HAR contains cookies", never fail.
- `--json`: print the results as JSON for other tools.
- `--url <url>`: fetch one URL's response headers with a HEAD request and check them. You can repeat it.

Exit codes: 0 means nothing matched `--fail-on`, 1 means something matched, and 2 means a file could not be read.

## In code

```js
import { explainFile } from '@frontendcasebook/explain';
const { kind, summary, findings } = explainFile('report.json');
```

Each finding has `tool`, `id`, `level` (`fix` or `note`), `title`, `why`, and where known `fix`, `detail`, `items` and `case` (a URL).

## Privacy

Everything runs on your machine. The only network request is the `--url` HEAD request you ask for. HAR files hold cookies and tokens, so strip them before you share one.

The same code runs the browser tools at [frontendcasebook.com/tools](https://frontendcasebook.com/tools/).

MIT licence. The cases it links to are © Animesh Pandey.
