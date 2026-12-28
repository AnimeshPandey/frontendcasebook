---
title: "Source maps and stack traces"
description: "Turn a minified error into a file and a line: how source maps work, how to make them without publishing your source, and how they go stale."
order: 36
checked: 2026-12-28
sources:
  - name: "ECMA-426, source map format"
    url: https://tc39.es/ecma426/
  - name: "esbuild, API"
    url: https://esbuild.github.io/api/
  - name: "Node.js, command line options"
    url: https://nodejs.org/api/cli.html
  - name: "MDN, Error.prototype.stack"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Error/stack
  - name: "MDN, SourceMap header"
    url: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/SourceMap
cases: [long-task-names-no-script]
book: [52-frontend-observability]
related: [frontend/production-debugging, frontend/bisect-and-reduce]
---

## In brief

Your production code is bundled and minified, so an error points at column 41208 of one long line. A source map translates that position back to the file, line and name you wrote.

## How it works

### The file

A source map is JSON: a list of original sources, a list of names, and a compact table from positions in the output to positions in those sources. It can also carry the original source text in `sourcesContent`. The output points to it with a comment at the end, or the server sends a `SourceMap` header.

### See it in Node

Save this as `cart.ts`:

```ts
type Line = { price: number; qty: number };

export function total(lines: Line[] | undefined): number {
  return lines!.reduce((sum, line) => sum + line.price * line.qty, 0);
}

total(undefined);
```

```sh
npm install esbuild
npx esbuild cart.ts --minify --sourcemap --format=esm --outfile=dist/cart.mjs
node dist/cart.mjs
node --enable-source-maps dist/cart.mjs
```

The first run reports the error inside a one letter function on line 1 of `cart.mjs`. The second reports it in `total` in `cart.ts`, line 4.

### Keep the map private

A public map with `sourcesContent` hands your source to anyone who asks. Many teams build maps, upload them to the error tracker and do not serve them. With esbuild, `--sourcemap=external` writes the map without adding the comment to the output.

## Where it breaks in production

### The map is from another build

The map must come from the exact build that is running. If two builds share a file name, the trace points at the wrong lines and looks believable. Name files by content hash and tag errors with a release id.

### No stack at all

`stack` is not part of the language standard, and browsers format it differently. Errors from scripts on another origin can arrive as only "Script error." unless the script is loaded with CORS.

### Grouping by the raw trace

Line and column numbers often change between releases, so the same bug can appear as new. Group after mapping back to source.

## Trade-offs

Maps cost build time and storage. Serving them publicly makes debugging in any browser easy and reveals source. Keeping them private needs an upload step that can fail without anyone noticing, so check it in the release. Keep old maps as long as old pages can still be open.

## Interview questions

### What is a source map? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A file that maps positions in built code back to the original files, lines and names, so that errors and debuggers show what you wrote.

**Follow-ups**

- Does the browser download it for every visitor?
- What else can it contain?

**Red flags**

- "It is the minified file."
- Not knowing that it can include source text.

</details>

### An error tracker shows a trace that makes no sense. Why? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Check that the release id on the error matches the maps uploaded. Then check that file names are unique per build and that nothing rewrote the file after the map was made, such as a second minifier.

**Follow-ups**

- The line is right and the function name is wrong. What would do that?
- How do you prevent it next time?

**Red flags**

- Debugging from the wrong trace for an hour.
- No release id on errors.

</details>

### Should production serve source maps? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** It depends on what the source reveals and who debugs. If it must stay private, upload maps to the tracker at release, remove them from the deployed files and test that they are not reachable. Never rely on a hidden name.

**Follow-ups**

- Secrets are in the source. Does hiding the map help?
- How long do you keep maps?

**Red flags**

- Treating minification as protection.
- Publishing maps by accident and not checking.

</details>

## Practise

**Exercise.** Build `cart.ts` with `--sourcemap=external`, run it with `--enable-source-maps`, and read the last line of the output file.

**Expected result.** The output has no `sourceMappingURL` comment, so Node reports the position in `cart.mjs`, while the `.map` file is still there to upload.
