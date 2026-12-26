---
title: Turning repeated review comments into rules a machine checks
description: Log the comments that keep coming back, then move each to the cheapest check that can enforce it, and keep a baseline that only shrinks.
date: 2026-12-26T23:55:00+05:30
tags: [eslint, ci, architecture]
cases: [eslint-flat-config, xss-innerhtml-trap, bundle-budget-ci-gate]
---

{% casey "tldr" %}Some review comments come back on every other pull request: remove the debug line, don't put API text into `innerHTML`, use the alias, where's the test. Write each one down once, then move it to the cheapest thing that can enforce it: a built-in ESLint rule, a `no-restricted-syntax` selector, or a small script for rules that need the whole repo. Give the scripts a baseline that can only shrink, run everything before the slow jobs, and leave the judgment calls to people. In my sample repo, the rules caught 9 problems in 4 of 7 made-up pull requests, and both checks together run in about 12 ms.{% endcasey %}

Every reviewer has a handful of comments they type from memory. "Remove the console.log." "This needs a test." "Can we not read env vars in a component?" Each one is reasonable, and each one costs a review round when it comes back. Worse, it depends on who reviews: the reviewer who cares about locales catches the date formatting, and the one who doesn't lets it through.

A comment that comes back is a rule nobody wrote down. Once it's written down, most of these can be checked by a machine on every change, in milliseconds, before a person looks at it.

I built a small sample repo to show the whole path: a made-up source tree, the review log it grew, the lint rules and guard scripts that came out of the log, and seven made-up pull requests to run them against.

## Start with a log

The first step is a plain file. Each entry is the comment as people actually write it, why it matters, and where it's enforced now:

```md
## r5: Pass a locale when formatting dates
`toLocaleDateString()` with no arguments uses the machine's locale, so tests
pass on one laptop and fail on another. Enforced: ESLint `no-restricted-syntax`.
```

The log is where a rule starts and where its reason lives. It's not where the rule is enforced: once a pattern is in the linter or a script, that check is the source of truth and the log entry just explains it. If the check and the log disagree, the check wins and the log gets fixed.

My sample log has nine entries. Eight became checks. One stays human, and I'll come back to it.

## Use a built-in rule first

Before writing anything custom, look for a rule that already exists. Two of my entries needed no code at all:

- "Remove the console.log" is ESLint's own `no-console`, with `warn` and `error` allowed.
- "Use the alias, not `../../`" is `no-restricted-imports` with a pattern. ESLint's patterns accept a `regex`, so `^\.\./\.\./` catches any import that climbs two folders.

Built-in rules are documented, and someone else has already fixed their edge cases.

## Write the rest as selectors

Most of the remaining comments describe a shape of code: "assigning to `innerHTML`", "reading `import.meta.env`", "calling `toLocaleDateString` with nothing". ESLint's `no-restricted-syntax` rule matches shapes like these with CSS-style selectors over the syntax tree, so each comment becomes one line of config:

```js
const see = (id, text) => `${text} (review-log.md#${id})`;

'no-restricted-syntax': [
  'error',
  { selector: "AssignmentExpression[left.property.name=/^(innerHTML|outerHTML)$/]", message: see('r2', 'Set textContent, or build elements; never assign HTML from data.') },
  { selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']", message: see('r2', 'Render text, not HTML from data.') },
  { selector: "MemberExpression[object.type='MetaProperty'][property.name='env']", message: see('r4', 'Read env vars in src/config.js only.') },
  { selector: "CallExpression[callee.property.name=/^toLocale(Date|Time)?String$/][arguments.length=0]", message: see('r5', "Pass the user's locale; the default is the machine's.") },
],
```

The env var rule needs one exception, the file whose job is reading env vars, so a second config block turns the rule off for `src/config.js` only.

Every message ends with the log entry it came from. Someone who hits the rule for the first time gets the reason one click away, instead of a bare "Restricted syntax" and a hunt for whoever added it.

{% casey "tip" %}Write the message as the review comment you'd have typed, plus the fix. "Read env vars in src/config.js only" is something a person can act on. "Usage of import.meta.env is restricted" just tells them they lost.{% endcasey %}

## Some rules need the whole repo

A linter looks at one file at a time. Three of my comments don't fit that:

- "This component is too big to review" (over 150 lines) is easy per file, but the repo already has two components over the limit, and nobody is going to split them in the same pull request that adds the rule.
- "Where is the test?" needs to know whether a second file exists.
- "This creates an import cycle" needs every file's imports.

Those went into `guards.mjs`, a 56-line script with no dependencies. It reads every file under `src/`, finds components over 150 lines, components with no `.test.jsx` beside them, and import cycles from a depth-first walk over the imports.

## A baseline that only shrinks

Turning on a new rule in an old codebase usually fails on day one, so people either don't turn it on or switch it to a warning that everyone ignores. A baseline fixes that. The script records today's violations in `guards-baseline.json`:

```json
{
  "r6": ["src/components/LegacyReport.jsx", "src/components/Settings.jsx"],
  "r7": ["src/components/LegacyReport.jsx"],
  "r8": []
}
```

Anything in the baseline is allowed for now. Anything new fails. When someone fixes a listed file, running the script locally removes it from the baseline, and in CI the script fails until that smaller baseline is committed. The list can shrink and can't grow back, which is why this is called a ratchet.

In the sample, the pull request that split the legacy report into two small components with tests did exactly that. CI failed because the baseline still listed the fixed file; after `npm run guards` the baseline went from 3 entries to 1, and CI passed.

{% casey "gotcha" %}Fail CI on a stale baseline, not only on new problems. Otherwise a fixed file stays in the baseline, and the next change can quietly make it worse again.{% endcasey %}

## Run them first

On the sample, ESLint took under 10 ms and the guards about 4 ms. Put them at the start of CI, before browser installs, builds and test suites, so a pull request with a stray `console.log` fails before the slow jobs start:

```yaml
- run: npm ci
- run: npm run lint
- run: node guards.mjs --ci
- run: npm test
```

The same commands run locally, so nobody needs CI to find out.

## What stays human

I ran seven made-up pull requests against the rules:

| Pull request | Caught | By |
|---|---|---|
| Debug line and a date | 2 | `no-console`, r5 selector |
| Show the note from the API | 2 | r4 and r2 selectors |
| Add a refunds row | 2 | `no-restricted-imports`, missing-test guard |
| Currency from the API module | 1 | import-cycle guard |
| Split the legacy report | 0 new | stale baseline, then passed after the update |
| Add a percent formatter | 0 | nothing to catch |
| A helper with a vague name | 0 | needs a person |

The last one adds `doStuff(data)`, which sums a list of totals. Nothing is wrong with its syntax, its imports or its size. What's wrong is the name, and whether that sum belongs in a generic helper at all. No selector can tell you a name is vague or a split is in the wrong place, and that's the review you want people spending their time on.

The log keeps an entry for this kind of comment too, marked "stays human", so it's clear it was considered and left to people on purpose.

## The results

| | Sample repo |
|---|---|
| Review-log entries | 9 (5 enforced by ESLint, 3 by guards, 1 left to people) |
| Problems caught in 7 made-up pull requests | 9, in 4 of them |
| Flags on the change with nothing wrong | 0 |
| ESLint, whole tree | under 10 ms |
| Guards, whole tree | about 4 ms |
| Baseline after the legacy split | 3 entries down to 1 |

## How to test it

Download the [whole sample](/writing/review-rules/sample.zip), then run `npm install` and `npm run check`. It copies the repo once per made-up pull request, applies the change, runs ESLint and the guards, and prints what each one caught as JSON. `npm run lint` and `npm run guards` run the checks on the sample itself; add a `console.log` or a component without a test and run them again.
