---
title: "Micro-frontends, and when not to"
description: "What independent front end deploys cost: shared dependencies, duplicate frameworks, contracts between teams, and the cheaper options."
order: 32
checked: 2026-12-28
sources:
  - name: "webpack, Module Federation"
    url: https://webpack.js.org/concepts/module-federation/
  - name: "MDN, import maps"
    url: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/script/type/importmap
  - name: "React, invalid hook call warning"
    url: https://react.dev/warnings/invalid-hook-call-warning
  - name: "MDN, iframe element"
    url: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/iframe
cases: [micro-frontend-boundary-drift, module-federation-boundary]
book: [66-dependency-graph-health, 69-web-components-and-shadow-dom, 97-multi-tenant-saas-frontends]
related: [frontend/migrating-without-a-big-bang, frontend/agreeing-an-api-contract]
---

## In brief

A micro-frontend is a part of one page that a team builds and deploys on its own. It solves an organisation problem: many teams waiting on one release. It adds a technical one: pieces that were never tested together now run together.

## How it works

### Four ways to join the pieces

| Way | Joined | Isolation | Main cost |
|---|---|---|---|
| Packages in a monorepo | at build | none | one release for everyone |
| Separate pages or routes | by navigation | strong | full page loads between them |
| Module federation or import maps | at run time | weak | versions meet in the browser |
| Iframes | at run time | strong | sizing, focus, messages |

A monorepo is not usually called a micro-frontend. Separate pages often are. Both solve the problem more often than people expect.

### Shared dependencies

With module federation, each build can offer modules to the others and use theirs. A shared module can be loaded once if the versions allow it, and two major versions can live side by side unless you mark it as a singleton. Separate copies of React can run side by side. Hooks fail when a component and the renderer drawing it use different copies.

Import maps do a smaller job with no bundler feature. A scope gives one folder a different version of a package. This page serves version 2 to the shell and version 1 to anything under `/legacy/`:

```html
<script type="importmap">
{
  "imports": { "money": "/money-2.js" },
  "scopes": { "/legacy/": { "money": "/money-1.js" } }
}
</script>
```

### A contract you can version

Give each piece one entry point and little else: `mount(element, props)` that returns `unmount`. Pass data and callbacks, not a shared store. Version the contract, and let the shell refuse a version it does not know with a visible message.

## Where it breaks in production

### A remote fails to load

One file on another team's host is missing. Without a boundary, the whole page is blank. Load each piece with a timeout and an error state that leaves the rest usable.

### The shell and a piece disagree

A team renames a prop and deploys. Nothing failed in their tests. Keep a contract test in both repositories, and keep old names working for one release.

### Styles and globals leak

Two pieces style `button` or write to the same storage key. Prefix or scope styles, and give each piece its own namespace.

### Old tabs ask for files that are gone

Every independent deploy can remove a chunk that an open page still wants. Keep old files for a while and handle the load error.

## Trade-offs

Independent deploys are the gain. You pay with more bytes when versions differ, errors that only appear in combination, and a platform someone must own. With one or two teams, a monorepo with clear package boundaries gives most of the separation at a fraction of the price. Iframes are the honest choice for code you do not trust: serve it from another origin, add `sandbox`, and check who sent each message.

## Interview questions

### What problem do micro-frontends solve? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Teams blocking each other on one build and release. If there is one team, or releases are already quick, there is nothing to solve and the run time costs remain.

**Follow-ups**

- What would you measure before deciding?
- What would you try first?

**Red flags**

- Choosing them because services on the back end are split.
- No answer for who owns the shell.

</details>

### Two teams ship different React versions. What happens? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** As separate copies with separate roots they can run, at the cost of two downloads, and components cannot be shared across them. If one tree ends up with two copies, hooks fail. Mark `react` and `react-dom` as singletons, agree on a version range and upgrade on a schedule.

**Follow-ups**

- How do you find out which version a user loaded?
- A singleton needs a major upgrade. How do you move?

**Red flags**

- "Federation handles it."
- No plan for upgrading the shared copy.

</details>

### How would you test that the pieces work together? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Contract tests for each entry point, a small set of end to end paths run against the real combination before and after each deploy, and a way to roll one piece back alone. Error reports must carry the version of every piece on the page.

**Follow-ups**

- Who is paged when the combination fails?
- How do you reproduce what a user had yesterday?

**Red flags**

- Testing each piece alone and nothing else.
- No versions in error reports.

</details>

## Practise

**Exercise.** Write `mountSafely(load, element, ms)` that calls a piece's `load`, then `mount`, and shows a short message in `element` if either fails or takes longer than `ms`. Test it with a loader that never settles.

**Expected result.** With `ms` set to 50, the message appears and the returned `unmount` does nothing and does not throw.
