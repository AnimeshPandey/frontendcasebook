---
title: "Monorepos: run only what changed without trusting a stale cache"
description: "Local packages, a dependency graph and cached tasks make a large repository fast. A cache key that misses an input makes it wrong."
order: 77
checked: 2026-12-30
sources:
  - name: "pnpm: workspaces"
    url: https://pnpm.io/workspaces
  - name: "Turborepo: caching"
    url: https://turborepo.dev/docs/crafting-your-repository/caching
  - name: "Turborepo: using environment variables"
    url: https://turborepo.dev/docs/crafting-your-repository/using-environment-variables
  - name: "TypeScript: project references"
    url: https://www.typescriptlang.org/docs/handbook/project-references.html
cases: [monorepo-turborepo-cache]
book: [65-monorepo-and-build-caching]
related: [frontend/modules-and-code-splitting, frontend/flaky-tests-and-ci-time, frontend/micro-frontends-and-when-not, frontend/dependencies-you-did-not-write]
---

## In brief

A monorepo keeps several packages in one repository, so one change can update a library and its users together. It stays fast only if each task runs when its inputs change and is skipped when they do not.

## How it works

### Local packages

A workspace lists the package folders, and packages depend on each other by name. With pnpm, `workspace:` in a version means the local copy or an error, never a package from the registry. On publish it is replaced with a real version.

### What is affected

The dependencies form a graph. Changing a package affects it and everything that imports it, directly or through others. A lockfile change is harder to narrow, and treating it as affecting everything is the safe choice.

### Caching

A task runner makes a fingerprint of a task's inputs: the package's files, its dependencies, the task's configuration and the variables you declare. On a match it restores the outputs without running the task. That is right only if the task gives the same output for the same inputs, and if every input is in the fingerprint.

By default Turborepo also filters the process environment to the variables you list, pass through or that it infers from your framework, such as `NEXT_PUBLIC_*`. A variable you only pass through is not in the fingerprint, and loose mode lets every variable through. Turborepo does not load `.env` files. Your framework does, so list them as inputs, or an edit to an ignored one will not change the fingerprint.

### Type checking

TypeScript project references split one large check into projects that build in dependency order with `tsc -b`, reusing what has not changed.

## Where it breaks in production

- A build reads a file outside the package that the fingerprint does not cover.
- A task declares no outputs, so a cache hit restores nothing.
- One package imports another by relative path, and the graph never learns of it.
- One app loads two copies of React because a shared package resolved a different version.
- CI compares with the wrong base commit and skips a changed package.

## Trade-offs

- One repository makes atomic changes easy. CI and code ownership then need real work.
- A remote cache saves time across machines. Whoever can write to it can change what others ship.
- Fine grained packages rebuild less. Each one adds configuration.

## Interview questions

### What problem does a monorepo solve? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** Sharing code between projects without publishing each change. A library and the apps that use it change in one pull request and are tested together.

**Follow-ups**

- What does it make harder?
- How does one package use another?

**Red flags**

- Says it means one large package.
- Says it removes versioning.

</details>

### CI passed from cache but the deployed app points at the old API address. What happened? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** The address comes from something the fingerprint does not include, such as an undeclared variable in loose mode or an env file that is not an input. The cached output from an earlier run was restored. Declare it as an input, then clear the entry.

**Follow-ups**

- How would you confirm which inputs were hashed?
- Should the address be baked in at build time at all?

**Red flags**

- Turns caching off for good.
- Reruns until it works.

</details>

### A monorepo of 80 packages takes 40 minutes in CI. What do you do? (senior)

<details>
<summary>Answer</summary>

**Strong answer.** Measure which tasks take the time. Run only affected ones against the right base, cache with correct inputs and outputs, split the slow test job across machines, and use project references for type checks. Keep a scheduled full run to catch what the graph misses.

**Follow-ups**

- How do you know the cache is not hiding a failure?
- What about flaky tests?

**Red flags**

- Buys bigger machines first.
- Skips tests on small changes.

</details>

### Would you move five repositories into one? (staff)

<details>
<summary>Answer</summary>

**Strong answer.** Ask what hurts now. If changes often span repositories and versions drift, one repository helps. Plan history, ownership, CI time, access rules and release of each artefact, and move one project first. If the teams rarely share code, published packages may be cheaper.

**Follow-ups**

- Who owns the build tooling afterwards?
- How would you know it failed?

**Red flags**

- Decides by what large companies do.
- Ignores access control.

</details>

## Practise

**Exercise.** Predict lines 4 and 5. Save as `affected.mjs` and run `node affected.mjs`.

```js
import { createHash } from 'node:crypto';

// Each package and the packages it imports.
const graph = { ui: [], 'api-client': [], checkout: ['ui', 'api-client'], admin: ['ui'], docs: [] };

function affected(changed) {
  if (changed.includes('pnpm-lock.yaml')) return Object.keys(graph).sort(); // coarse, and safe
  const hit = new Set(changed.map((file) => file.split('/')[1]).filter((name) => name in graph));
  for (let grew = true; grew; ) {
    grew = false;
    for (const [name, deps] of Object.entries(graph)) {
      if (!hit.has(name) && deps.some((dep) => hit.has(dep))) {
        hit.add(name);
        grew = true;
      }
    }
  }
  return [...hit].sort();
}

// A cache key covers a package's own source and the keys of everything it imports.
const key = (name, source) => createHash('sha256')
  .update(JSON.stringify([source[name], graph[name].map((dep) => key(dep, source))]))
  .digest('hex').slice(0, 8);

console.log('1.', affected(['packages/ui/button.ts']));
console.log('2.', affected(['packages/docs/intro.md']));
console.log('3.', affected(['pnpm-lock.yaml']));

const before = { ui: 'v1', 'api-client': 'v1', checkout: 'v1', admin: 'v1', docs: 'v1' };
console.log('4. admin changes, checkout key same:', key('checkout', before) === key('checkout', { ...before, admin: 'v2' }));
console.log('5. ui changes, checkout key same:', key('checkout', before) === key('checkout', { ...before, ui: 'v2' }));
```

**Expected result.** `1.` lists `admin`, `checkout` and `ui`. `2.` lists only `docs`. `3.` lists all five, because the lockfile changed. `4. admin changes, checkout key same: true`: checkout does not import it. `5. ui changes, checkout key same: false`: the key includes the keys of what it imports, so checkout is rebuilt.
