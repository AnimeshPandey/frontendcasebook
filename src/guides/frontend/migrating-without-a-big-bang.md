---
title: "Migrating without a big bang"
description: "Move a live frontend from old code to new in steps that can ship, be measured and be undone, then remove the old one."
order: 21
checked: 2026-12-28
sources:
  - name: "Martin Fowler, Strangler Fig"
    url: https://martinfowler.com/bliki/StranglerFigApplication.html
  - name: "Martin Fowler, Branch By Abstraction"
    url: https://martinfowler.com/bliki/BranchByAbstraction.html
  - name: "Software Engineering at Google, Large-Scale Changes"
    url: https://abseil.io/resources/swe-book/html/ch22.html
  - name: "Software Engineering at Google, Deprecation"
    url: https://abseil.io/resources/swe-book/html/ch15.html
  - name: "jscodeshift"
    url: https://github.com/facebook/jscodeshift
  - name: "ESLint, no-restricted-imports"
    url: https://eslint.org/docs/latest/rules/no-restricted-imports
cases: [deploy-skew-chunk-404]
book: [67-migration-strategies, 50-feature-flags-and-rollouts]
related: [frontend/releasing-safely, frontend/design-docs-and-decisions, frontend/dependencies-you-did-not-write]
---

## In brief

A rewrite that ships on one day puts every new bug in front of every user at once, and it is worth nothing until the last part is done. Move one slice at a time, keep both versions able to run, and plan the removal of the old one from the start.

## How it works

### Cut a slice

Choose a unit a user can reach: a route, a widget, one call to the server. New code sits beside the old and takes over that slice. Martin Fowler names this the strangler fig, after a plant that grows around a tree until it can stand alone.

### Put a seam in front

When many places use one thing, such as a date library or a button, first make them call your own wrapper. Then change what is behind the wrapper, a few callers or a few users at a time. Fowler calls this branch by abstraction. The main branch stays releasable the whole way.

### Change code with a tool

For mechanical edits, write a codemod, for example with jscodeshift. Review the script and a sample of its output. Split the result into pull requests that each build and pass their tests alone. Google describes its large changes the same way: independent pieces, each tested and reviewed.

### Stop new uses

A migration loses if people keep adding the old thing. Make the build fail when the count goes up, and also when it goes down until someone lowers the limit. This script guards imports of an old library. It expects `ratchet.json` to hold `{"max": 2}`, or whatever today's count is.

```js
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const OLD = /\b(?:from|import)\s+["']old-dates(?:\/[^"']*)?["']/g;
const { max } = JSON.parse(readFileSync("ratchet.json", "utf8"));
const count = readdirSync("src", { recursive: true })
  .filter((file) => /\.[cm]?[jt]sx?$/.test(file))
  .reduce((sum, file) => sum + (readFileSync(join("src", file), "utf8").match(OLD)?.length ?? 0), 0);

if (process.argv.includes("--write") && count < max) {
  writeFileSync("ratchet.json", JSON.stringify({ max: count }) + "\n");
} else if (count !== max) {
  console.error(`old-dates imports: ${count}, limit ${max}.`);
  console.error(count > max ? "Do not add new ones." : "Lower the limit: node ratchet.mjs --write");
  process.exit(1);
}
console.log(`old-dates imports: ${count}`);
```

It finds static imports of `old-dates` and its subpaths. `require()` and `import()` slip past. ESLint `no-restricted-imports` is a better guard for static imports (use its `patterns` option to cover subpaths), with the script kept for the count.

### Finish

Decide early who removes the old code, by what date, and what happens to callers who have not moved. Google separates advisory deprecation, with no deadline, from compulsory deprecation, usually with a deadline for removal. It strongly advises putting a team on helping people move. It warns that advisory ones should not be counted on to do most of the work, and that a deprecation without a named owner is unlikely to progress.

## Where it breaks in production

- Old and new share stored data with different shapes. The new one writes what the old one cannot read, so turning it off breaks users. Keep one format both can read until the old code is gone.
- Behaviour nobody wrote down is lost: focus order, keyboard shortcuts, analytics events, error cases. List them for a slice before moving it.
- The flag stays for ever. Give each one an owner and a removal date.
- Users download both stacks: two routers, two sets of components. Watch bundle size per slice.
- The easy pages move and the hard ones stay for years, so the team maintains two systems.

## Trade-offs

- A seam and two implementations are code you will delete. A one day switch is cheaper when the thing is small and one revert undoes it.
- A codemod pays for itself across many call sites. For five, edit by hand.
- Moving page by page keeps each step small, and users see two styles for a while.

## Interview questions

### Why is a rewrite released in one go risky? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** Every new fault arrives at once, it is hard to tell which change caused what, and rolling back throws away everything. Small steps find faults while each change is still small.

**Follow-ups**

- What can you still release while the work goes on?
- How would you undo one step?

**Red flags**

- "We will test it all at the end."

</details>

### Two hundred files use a data library you want to replace. What do you do? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** Wrap the library, move callers to the wrapper with a codemod where the calls are regular, then swap the inside of the wrapper for one group of screens behind a flag. Add a lint rule or count so no new direct use appears, and compare errors and timings between the two.

**Follow-ups**

- What about calls the codemod cannot rewrite?
- How do cached responses behave during the switch?

**Red flags**

- One pull request with every file in it.
- No way to turn the new library off.

</details>

### A migration has sat at half done for six months. What now? (senior)

<details>
<summary>Answer</summary>

**Strong answer.** Find out what the remaining half costs and what finishing is worth. Then either name an owner and a date and give that team the work, or stop, say so, and make the two systems a supported state. Drifting is the worst choice.

**Follow-ups**

- How do you get the time from product owners?
- What would make you roll the finished half back?

**Red flags**

- Adding a deprecation warning and waiting.

</details>

### When would you advise against migrating? (staff)

<details>
<summary>Answer</summary>

**Strong answer.** When the old system is stable, rarely changed and not blocking anything, or when the team cannot fund the removal. The cost of running two systems is real, so a migration that cannot finish can be worse than none.

**Follow-ups**

- What evidence would change your mind?
- Is there a smaller change that gets most of the value?

**Red flags**

- "The new one is more modern."

</details>

## Practise

**Exercise.** Pick a library you want to remove from a project. Add a thin wrapper, move two callers to it, save the script above, and set `ratchet.json` to the number of direct imports left.

**Expected result.** Adding a new direct import fails the script. Removing one also fails it, until you run `node ratchet.mjs --write` and the limit drops.
