---
title: "Modules and code splitting: what loads, when, and what can go wrong"
description: "A module runs once and its exports stay live. import() splits the bundle, and a split file can fail to load, above all just after a release."
order: 61
checked: 2026-12-29
sources:
  - name: "MDN, JavaScript modules"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules
  - name: "MDN, import()"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/import
  - name: "Vite, load error handling"
    url: https://vite.dev/guide/build
  - name: "webpack, tree shaking"
    url: https://webpack.js.org/guides/tree-shaking/
cases: [tree-shaking-side-effects, deploy-skew-chunk-404, bundle-analyzer-chunk, monorepo-shared-chunk]
book: [17-code-splitting, 64-module-graph-and-tree-shaking]
related: [frontend/micro-frontends-and-when-not, frontend/releasing-safely]
---

## In brief

Static `import` lines describe a graph that a bundler can read without running your code. It uses that graph to drop unused exports and to group files. `import()` marks a point where part of the graph can wait until it is needed.

## How it works

### One instance

A module is evaluated once, however many files import it. An import is a live view of the export, so a later change is seen. Copying it into a variable takes the value of that moment.

### Splitting

An `import()` call returns a promise for the module. Bundlers put what it needs into a separate file, unless something already loads it statically. Split where people already wait, such as a route or a dialog that few open. Too many small files mean many requests and a page that loads in steps.

### Removing unused code

A bundler may drop an export nobody imports only if leaving it out changes nothing else. A file that does something on import, such as adding a global or a style, has a side effect. The `sideEffects` field in `package.json` is how a package says which files are safe to skip.

### When loading fails

A release can remove the file an open tab is about to ask for. Catch the rejected `import()`, and offer a reload. Vite also emits a `vite:preloadError` event for this.

## Where it breaks in production

- A tab open since yesterday clicks a route and gets a blank screen because the old file is gone.
- Importing one function pulls in a whole library.
- A package is marked free of side effects and its stylesheet disappears from the build.
- Two copies of a library are bundled and code that compares instances stops working.
- Each component is split, and the page becomes a chain of requests.

## Trade-offs

- Splitting makes the first load smaller and adds a wait later, which a preload can shorten.
- Keeping old files on the server after a release helps open tabs and costs storage.
- One shared chunk is cached well and invalidated by any change to anything in it.

## Interview questions

### What is the difference between `import x from` and `import()`? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** The first is static: it is resolved before the module runs and is always loaded. The second is an expression that loads when it runs and returns a promise, so it can be conditional and can fail.

**Follow-ups**

- Where can a static import be written?
- What does a bundler do with `import()`?

**Red flags**

- Says both load at the same time.
- Does not mention that it returns a promise.

</details>

### After a release, some people see "Failed to fetch dynamically imported module". Why, and what do you do? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** Their tab is still running the old build, which asks for files that the release removed. Keep previous files available for a while, catch the error around lazy loads and offer a reload, and make sure the HTML is not cached for long.

**Follow-ups**

- Should the app reload by itself?
- How would you know how often it happens?

**Red flags**

- Reloads in a loop on any error.
- Tells people to clear their cache.

</details>

### The bundle grew by 200 kB in one pull request. How do you find out why and stop a repeat? (senior)

<details>
<summary>Answer</summary>

**Strong answer.** Compare bundle reports before and after, find the new path in the module graph, and check for a second copy of a library or a wide import. Then add a size budget in CI that fails with the name of the file that grew.

**Follow-ups**

- What would you measure besides size?
- Who owns the budget?

**Red flags**

- Minifies harder.
- Raises the budget and moves on.

</details>

## Practise

**Exercise.** Predict every line, then run it. It needs only Node. Save as `modules.mjs` and run `node modules.mjs`.

```js
// Each data: address is a whole module, so this runs as one file.
const module = (code) => `data:text/javascript,${encodeURIComponent(code)}`;
const counter = module(`
  console.log('counter module runs');
  export let count = 0;
  export const add = () => count++;
`);

console.log('1. before import');
const first = await import(counter);
const second = await import(counter);
console.log('2.', first === second);

first.add();
console.log('3.', second.count);

const { count } = first;
first.add();
console.log('4.', count, first.count);

const broken = module(`throw new Error('failed while running');`);
for (const attempt of [1, 2]) {
  await import(broken).catch((error) => console.log(`5.${attempt}`, error.message));
}
```

**Expected result.** `1. before import` prints before `counter module runs`, which prints once. Then `2. true`, `3. 1` and `4. 1 2`. Both attempts on the broken module report `failed while running`: a module that threw stays failed. A failed download differs. In Chromium and Firefox on 29 December 2026, calling `import()` again asked for the file again.
