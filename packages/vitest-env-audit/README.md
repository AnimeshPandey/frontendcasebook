# @frontendcasebook/vitest-env-audit

When a Vitest config sets `environment: 'jsdom'` for the whole suite, every test file pays for a DOM, even the ones that only test a date formatter. On a cold worker jsdom takes a few hundred milliseconds to a few seconds per file. `vitest-env-audit` finds the files that never needed it.

```sh
npm i -D @frontendcasebook/vitest-env-audit
npx vitest-env-audit
```

On this package's test fixture, four files under `environment: 'jsdom'`:

```
1 file passes without a DOM. Pin it to node to save about 1.5 s of environment setup per run:
  src/math.test.js  (jsdom, 1492 ms)

Run again with --write to add "// @vitest-environment node" to each, or move them to a node project.

1 file stays on a DOM because tests in it skip themselves without one:
  src/guarded.test.js: 1 skipped

1 file needs a DOM:
  src/dom.test.js: document is not defined

1 file already picks its environment with a @vitest-environment comment, left as it is.
```

## How it decides

It runs the suite twice: once as configured, and once with `--environment node`. A file is listed when:
- it passed as configured, and every test that passed then still passes in node;
- no test skips itself, so a `skipIf(typeof window === 'undefined')` doesn't count as a pass;
- it has no `@vitest-environment` comment, so files that already chose stay as they are;
- it isn't already on node.

The time is each file's own environment setup, as Vitest measures it, summed. With several workers the wall-clock saving is smaller than that sum, but CI minutes go down by about the sum.

## Options

- `--write`: add `// @vitest-environment node` to the top of each listed file. Run your tests once after.
- `--json`: print everything as JSON.
- `-- <vitest args>`: passed to both runs, for example `-- --project unit` or `-- src/utils`.

If every file fails in node with the same error, a setup file probably touches `window` or `document`. The report names the error. Guard that code with `if (typeof window !== 'undefined')` and run the audit again.

Needs Vitest 3 or later. Tested with Vitest 5.1 and jsdom 31.

## Safety and support

- It runs your own Vitest twice and sends nothing anywhere. `--write` edits only the files it lists. No runtime dependencies: Vitest is a peer.
- From 0.1.1, each release is published by `.github/workflows/publish-vitest-env-audit.yml` from a tag named `vitest-env-audit-v<version>`, through npm trusted publishing with provenance: the npm page shows the commit and workflow it was built from, and no token is stored.
- Report a security problem privately through the [security policy](https://github.com/AnimeshPandey/frontendcasebook/security/policy). Anything else: [open an issue](https://github.com/AnimeshPandey/frontendcasebook/issues).

MIT licence.
