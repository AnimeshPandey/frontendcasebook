# @frontendcasebook/support-claims

Docs say "supported from Chrome 116, Firefox 124, Safari 17.4" or "Baseline since January 2025". Those claims go stale, or were wrong from the start. This command finds them in Markdown and HTML, and checks each one against [web-features](https://github.com/web-platform-dx/web-features), the data behind Baseline and MDN's browser support tables.

```text
$ npx @frontendcasebook/support-claims docs --claims claims.json --data web-features.json
Changed (1)
- docs/guide.md: "shipped in Chrome 141, Firefox 150 and Safari 27" (`api.Document.ariaNotify`). web-features gives Firefox 151, not 150. web-features no longer lists Safari support.

Gone (1)
- docs/gone.md: "from Chrome 99" (`api.Foo`). The file is missing.

Not listed (1)
- docs/notes.md: "Container queries are Baseline widely available since August 2025"

Still true, and there is more to say (1)
- docs/guide.md: "The dialog element has been Baseline since March 2022" (`dialog`). Still true, and it has been Baseline widely available since 14 Sep 2024.

4 claims in 2 files checked against web-features local file: 1 still matches.
```

That is the real output on the package's test fixture. It exits 1, so CI fails.

ESLint compat plugins and doiuse check your code. This checks your prose.

## How it works

1. It finds every browser version ("Chrome 116", "Safari 17.4") and Baseline date ("Baseline since January 2025", "Baseline widely available since August 2025") in `.md`, `.mdx`, `.html`, `.njk` and `.txt` files.
2. `--write` adds each one it hasn't seen to `support-claims.json`, with the versions and date the sentence states:

```json
{
  "claims": [
    { "file": "docs/guide.md", "quote": "(Chrome 116, Firefox 124, Safari 17.4)", "key": "api.AbortSignal.any_static",
      "support": { "chrome": "116", "firefox": "124", "safari": "17.4" } },
    { "file": "docs/guide.md", "quote": "The dialog element has been Baseline since March 2022", "feature": "dialog", "baseline": "low 2022-03" }
  ],
  "ignore": [
    { "file": "docs/notes.md", "quote": "tested in Chrome 159", "why": "the browser a test ran in" }
  ]
}
```

3. You fill in what each claim is about: a browser-compat-data `key` (as on MDN, such as `api.AbortSignal.any_static`) or a web-features `feature` id (such as `dialog`). `"safari": null` means "Safari doesn't have it", and the check fails once it does. A quote that is not a support claim goes in `ignore` with a reason.
4. Every later run compares each claim with web-features and fails when a version or date no longer matches, when the quote is no longer in the file, or when a new claim appears that is not listed.

## Options

| Option | Default | |
| --- | --- | --- |
| files or folders | `.` | Where to look. `node_modules`, `.git`, `dist`, `build` and `_site` are skipped. |
| `--claims <file>` | `support-claims.json` | The claims file |
| `--data <file>` | latest from npm | A web-features `data.json` to use instead, for a pinned or offline run |
| `--write` | | Add the claims not listed yet |
| `--json` | | Print every result as JSON |

Exit code 1 when a claim changed, its quote is gone, or a claim is not listed or has no key. "Still true, and there is more to say" (newly available became widely available) does not fail.

## In code

```js
import { check, mentions, stub, webFeatures } from '@frontendcasebook/support-claims';
const { data } = await webFeatures();
const results = check({ files: new Map([['docs/guide.md', text]]), claims, ignore }, data);
// [{ file, quote, key, verdict: 'ok' | 'refresh' | 'changed' | 'gone' | 'unlisted' | 'no-key', notes }]
```

## Safety and support

- Your files never leave your machine. Without `--data`, the command makes two GET requests, to registry.npmjs.org for the latest web-features version and to unpkg.com for its `data.json` (about 5 MB). `--write` edits only the claims file. No runtime dependencies; Node 20.19 or later.
- From 0.1.1, each release is published by `.github/workflows/publish-support-claims.yml` from a tag named `support-claims-v<version>`, through npm trusted publishing with provenance: the npm page shows the commit and workflow it was built from, and no token is stored.
- Report a security problem privately through the [security policy](https://github.com/AnimeshPandey/frontendcasebook/security/policy). Anything else: [open an issue](https://github.com/AnimeshPandey/frontendcasebook/issues).

The same check runs every week on the [Frontend Casebook](https://frontendcasebook.com/) cases, over 23 claims.

MIT licence.
