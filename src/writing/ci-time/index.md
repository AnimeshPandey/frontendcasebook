---
title: Where 25 minutes of CI went
description: A job that ran after every merge took 25 minutes. Timing each step showed four things to fix, and it now takes under 8.
date: 2026-12-24T09:50:00+05:30
tags: [ci, github-actions, eslint, performance]
cases: [bundle-budget-ci-gate, monorepo-turborepo-cache]
---

{% casey "tldr" %}Time every step over a few dozen runs before you change anything. Run the one-second checks first, move the slow check that never fails to a nightly run, type-check once, and give ESLint `--cache-strategy content`. Those four changes took one job from 25 minutes to under 8.{% endcasey %}

Every merge to our main branch starts one long job. It checks types, lint and formatting, makes a production build, measures the bundle, runs layout tests in a real browser and finishes with Lighthouse. In late November its median run took 25 minutes.

The job runs after the merge, so its length is how long main can be broken before anyone hears about it. It also runs one at a time. Of the last 50 runs I looked at, 16 never started, because a newer merge had taken their place in the queue.

(Unit tests aren't in that number. They run on our own machines, and that trade-off deserves its own post.)

## Time the steps first

GitHub records when each step of a job starts and ends, so nobody has to add timers. This script reads those records and prints the median for each step:

```js
import { createInterface } from 'node:readline';

const median = (list) => {
  const s = [...list].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

const times = new Map();
let runs = 0;
for await (const line of createInterface({ input: process.stdin })) {
  const { jobs } = JSON.parse(line);
  if (!jobs.every((job) => job.conclusion === 'success' || job.conclusion === 'skipped')) continue;
  runs += 1;
  for (const step of jobs.flatMap((job) => job.steps)) {
    if (step.conclusion === 'skipped' || !step.completed_at) continue;
    const seconds = (new Date(step.completed_at) - new Date(step.started_at)) / 1000;
    times.set(step.name, [...(times.get(step.name) ?? []), seconds]);
  }
}

console.log(`${runs} passing runs`);
[...times]
  .map(([name, list]) => [name, median(list)])
  .sort((a, b) => b[1] - a[1])
  .slice(0, 8)
  .forEach(([name, seconds]) => console.log(`${String(seconds).padStart(5)} s  ${name}`));
```

Feed it your last 50 runs with the GitHub CLI:

```bash
gh run list --workflow ci.yml --branch main --limit 50 --json databaseId --jq '.[].databaseId' |
  while read id; do gh api "repos/OWNER/REPO/actions/runs/$id/jobs" --jq '{jobs}'; done |
  node slow-steps.mjs
```

Fifty was enough to see what failed. For the timings I took the whole last week of November, which had 70 runs. Of those, 43 passed, and most of the others were replaced in the queue:

| Step | Median (share of the job) |
|---|---|
| Layout tests in a real browser | 681 s (45%) |
| Lint, formatting, import cycles and build, side by side | 510 s (34%) |
| Type check | 195 s (13%) |
| Lighthouse on the sign-in page | 39 s (3%) |
| Everything else | 70 s (5%) |

Two steps were nearly 80% of the job. I also wrote down what had failed in the last 50 runs. Only one check had, and it was one of the quickest.

## The one-second check ran last

We keep component files under a line limit, and a small script enforces it in about a second. It ran near the end of the job, after the layout tests and the type check.

Three runs in a row failed on it. They took 14.5, 16.3 and 16.8 minutes to report a problem that takes one second to find.

I moved that script and two others like it to the top, right after the install. They've failed twice since, and reported in 1.1 and 1.2 minutes. Most of that is setting up Node and installing packages.

It took a few lines of YAML, and it's the change I'd make first in any repo. Sort your checks by how long they take, and let the cheap ones fail early.

## The slowest check had never failed

When we added the layout tests, they took about 80 seconds. The comment in the workflow file still said so. By November there were 765 of them in 53 files, running one after another, and they took more than 11 minutes.

They hadn't failed once in those 50 runs. They're still worth having, because nothing else we run can see text spill out of a card. They just don't need to hold up every merge. I moved them to a nightly job that anyone can also start by hand.

That has a cost: a layout break can now sit on main for up to a day, unless somebody starts the job by hand after a big layout change.

{% casey "gotcha" %}When a scheduled run fails, GitHub notifies one person. It's usually whoever last edited the schedule, or whoever switched the workflow back on. Send the failure somewhere your whole team already looks.{% endcasey %}

## The type checker ran twice

The job had a type check step. Later it ran the same build script we use on our laptops, which looked like most Vite projects:

```json
"build": "tsc -b && vite build"
```

So `tsc` ran again. In the run I opened, the second pass took 271 seconds before Vite started. Vite strips types without checking them, so it doesn't need that pass at all.

A repeat `tsc -b` is supposed to be quick, because it skips work it has already done. Ours had nothing saved to skip with, for a reason that's under "What's left".

CI now calls `vite build` directly, and the laptop script stays as it was. Check your own build script for this. It's easy to miss, because both passes succeed and the log looks busy either way.

## The lint cache was restored and never used

We saved ESLint's cache after every run and restored it before the next one. The log said "Cache restored", and ESLint still checked every file.

By default, ESLint decides whether a file has changed by its modification time. Git doesn't store modification times, so on a fresh checkout every file looks new.

You can see it with 200 small files and a lint rule that counts how often it runs:

```text
files linted          first run   run again   after a fresh checkout
metadata                  200           0         200
content                   200           0           0
```

`metadata` is the default. `content` compares what's in the file, which is what CI needs:

{% raw %}

```yaml
- uses: actions/cache@v6
  with:
    path: .eslintcache
    key: eslint-${{ github.sha }}
    restore-keys: eslint-
- run: npx eslint . --cache --cache-strategy content
```

{% endraw %}

The key has the commit in it, so every run saves a fresh cache. The `restore-keys` line finds the most recent one.

Check your rules before you copy this. ESLint caches each file by itself, so a rule that reads types or follows imports into other files can miss a problem. I tried it: I made `save()` async in one file, and the cached run said nothing about the missing `await` in another. A run without the cache reported it. If you use typescript-eslint's type-aware rules, [its docs](https://typescript-eslint.io/troubleshooting/faqs/eslint/) advise against `--cache`.

Prettier already compares contents by default, but only when you pass `--cache`, and we weren't passing it. It keeps its cache in `node_modules/.cache/prettier`, and `npm ci` deletes `node_modules`, so restore that folder after the install.

On my laptop, with 200 files touched to copy a fresh checkout, linting the whole repo went from 55 seconds to 6, and formatting from 41 to 6.

## Before and after

| Step | Before | After |
|---|---|---|
| Layout tests | 681 s | nightly |
| Lint, formatting, import cycles and build | 510 s | 140 s |
| Type check | 195 s | 189 s |
| Lighthouse | 39 s | 39 s |
| **Whole job, median** | **25.0 min** | **7.6 min** |

That's 43 passing runs before and 117 after. The slowest run since the change took 12.5 minutes, and the fastest one before it took 19.2.

## What's left

The type check is now the biggest step, at 189 seconds. We save its state between runs, the way we do for lint, and the time barely moved. When I opened the saved file, I saw why. It had a list of file names in it and nothing about what had been checked.

That's all `tsc -b` writes when a config sets `tsBuildInfoFile` and leaves out `incremental`. A new Vite React project is set up the same way, so yours may have the same empty cache. One line fixes it:

```json
{
  "compilerOptions": {
    "incremental": true,
    "tsBuildInfoFile": "./node_modules/.tmp/app.tsbuildinfo"
  }
}
```

In a 400-file test project with the saved file restored, a fresh checkout went from checking everything again to checking nothing. I haven't turned it on in our job yet, so I don't have a CI number for it.

I'd also put a date next to any timing I write in a comment. "About 80 seconds" was right on the day someone typed it.

## Try it on your own job

1. Get the median time of every step over your last 50 runs.
2. Write down which steps failed in those runs.
3. Put anything that takes a second at the top.
4. Find checks that are slow and never fail, and ask whether every merge needs them.
5. Look inside your build script for a second type check.
6. Add `--cache-strategy content` to ESLint, unless your rules read other files, as type-aware and import rules do. Then confirm that the second run is faster.
7. Open your `.tsbuildinfo` file. If it only lists file names, turn on `incremental`.

{% casey "tip" %}"Cache restored" in the log only means the file came back. To find out whether anything used it, look at how long the step took, or open the file.{% endcasey %}
