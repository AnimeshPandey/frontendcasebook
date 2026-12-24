---
title: Our bundle budget passed at 517 kB
description: I wrote a size check that watched one file. It caught two big jumps and missed most of what the browser was downloading.
date: 2026-12-24T09:40:00+05:30
tags: [performance, vite, react, bundling]
cases: [bundle-budget-ci-gate, bundle-analyzer-chunk, tree-shaking-side-effects]
---

{% casey "tldr" %}Put the limit on everything the browser downloads before the first screen, because a single file can pass while the page gets heavier. Warn when the room left gets small. And when a page file suddenly grows, look at its imports: in the sample below, one `memo()` behind a barrel file adds 103 kB to the home page.{% endcasey %}

Last summer I added a size check to our build. If the main script went over 400 kB, gzipped, the build failed. The vendor file had its own limit of 180 kB.

Two months later, a teammate added up everything the browser had to download before it could show the first screen. It came to 517 kB, and my check had passed that day.

It had already caught two big jumps by then, so I'll start with those.

## It was good at sudden jumps

It failed the first time I ran it on current code. My branch had fallen 285 commits behind main, and after I caught up, the main script was 540 kB. Four imports added in the meantime had pulled whole features into it. With those four changed, it was 287 kB.

Six weeks later it failed again. One change had taken the main script from 398 kB to 532. The change itself was small: its two new components were under 4 kB together.

I compared the list of modules in the main script before and after, using a bundle analyzer. The new build had 490 extra modules. Most of the weight was a chart library that the new page never used.

## How 4 kB of code adds 135

Both failures came down to the same kind of import. This is a page file in an app that splits its code by route:

```jsx
import { createFileRoute } from '@tanstack/react-router';
import { ReportPage, readReportSearch } from '../report';

export const Route = createFileRoute('/report')({
  validateSearch: readReportSearch,
  component: ReportPage,
});
```

The router loads `ReportPage` only when somebody opens the page. It needs `readReportSearch` straight away, to read the address bar on every navigation. Both come from the folder's `index.js`, which re-exports everything in the folder (a barrel file).

We even had a written rule against this import, because the barrel makes the page load early. But when I built a small app to show it here, nothing happened. The page stayed in its own file.

Then I wrapped the page in `memo()`, the way many real pages are:

| Version of the same app | First load |
|---|---|
| Barrel import, plain component | 90.7 kB |
| Barrel import, component wrapped in `memo()` | 193.8 kB |
| Two direct imports, component wrapped in `memo()` | 90.7 kB |
| Barrel import, `memo()`, and `"sideEffects": false` | 90.7 kB |

The bundler will drop a re-export from the first load if it can prove that loading the file does nothing. A plain function does nothing. `memo(...)` is a function call at the top of the file, and the bundler can't tell what that call does, so it keeps the file. The page's own imports come with it, and here that's a chart library: 103 kB on a home page with no chart.

`memo()` is only the example I picked. A call to `createContext()`, a schema built at the top of a file or a line that registers something will do the same.

We fixed ours with direct imports:

```jsx
import { ReportPage } from '../report/ReportPage.jsx';
import { readReportSearch } from '../report/search.js';
```

{% casey "gotcha" %}`"sideEffects": false` in package.json also fixes it, for the whole app at once. It tells the bundler that no file matters just for being loaded. If some of yours do, such as CSS imports, list them there or they can vanish from the build.{% endcasey %}

## It said nothing about slow growth

Look at the two failures again. The first one ended at 287 kB. Six weeks later, the build just before the second failure was at 398, with 2 kB of room left.

So 110 kB had arrived in smaller steps, and the size check had said nothing. Two older pages had the same import mistake, and between them they held about 85 kB of the main script. By then, any change that added more than 2 kB would have failed, whoever made it.

A limit only speaks when somebody crosses it. A warning at 90% would have pointed at those two pages while there was still room.

## It couldn't see the other files

The main script was 280 kB on the day of the 517. It's one of several files that the page loads before it can show anything:

| File | Size | Limit |
|---|---|---|
| Main script | 280 kB | 400 kB |
| Vendor file | 140 kB | 180 kB |
| Chat library | 79 kB | none |
| Two smaller files | 18 kB | none |

Both limits passed, with room to spare. Nothing looked at the last two rows. And 108 kB of that main script was translated text for every page in the app, which a limit of 400 was never going to question.

My teammate moved the translations to the pages that use them, and loaded the chat library and the signed-in frame later. The first load went from 517 kB to 239, and the sign-in page's Lighthouse score from 74 to 91. The budget changed too: it now covers the whole first load.

That new limit caught something before the work had even merged. A clean-up step for signing out had pulled one page's data code into every page.

## A check that counts everything

Vite can write a manifest that lists each output file and what it imports (`build: { manifest: true }`). Start at the entry, follow the static imports, and you have the first load:

```js
// usage: node first-load.mjs <dist> <budget in kB>
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const [dist, budget] = [process.argv[2], Number(process.argv[3])];
const manifest = JSON.parse(readFileSync(join(dist, '.vite/manifest.json'), 'utf8'));

const files = new Set();
const visit = (key) => {
  const chunk = manifest[key];
  if (files.has(chunk.file)) return;
  files.add(chunk.file);
  chunk.imports?.forEach(visit);
};
Object.keys(manifest).filter((key) => manifest[key].isEntry).forEach(visit);

const sizes = [...files].map((file) => [file, gzipSync(readFileSync(join(dist, file))).length / 1000]);
const total = sizes.reduce((sum, [, kb]) => sum + kb, 0);
const left = budget - total;

sizes.sort((a, b) => b[1] - a[1]).forEach(([file, kb]) => console.log(`${kb.toFixed(1).padStart(7)} kB  ${file}`));
console.log(`${total.toFixed(1).padStart(7)} kB  first load, ${left.toFixed(1)} kB left of ${budget}`);
if (left < 0) {
  console.error('FAIL: over budget');
  process.exit(1);
}
if (left < budget * 0.1) console.warn('WARNING: under 10% left, look at what grew before the next change hits the limit');
```

On the sample app with the `memo()` version and a budget of 120 kB:

```text
  193.8 kB  assets/index-DxGrGEaV.js
  193.8 kB  first load, -73.8 kB left of 120
FAIL: over budget
```

It counts scripts only, so CSS and fonts need limits of their own. Our real check still has no warning like the one on the last line. That's the next thing I'd add.

## Then give each page a limit

The first load is what every visitor pays. Each page adds its own files on top, and a budget for the first load can't see those.

In December I added a limit for each of our 61 pages, set 5% above what the build measured. It has already stopped a build over a single extra file: 76 against a limit of 75.

Counting files per page also showed that many were tiny. Telling the bundler to fold anything under 10 kB into a neighbour took the average from 107 script files to 79, with the total size about the same.

## The numbers in order

| When | Measure | Before | After |
|---|---|---|---|
| August | Main script | 540 kB | 287 kB |
| 19 Sep | Main script | 532 kB | 352 kB |
| 23 Sep | Main script | 333 kB | 273 kB |
| October | First load | 517 kB | 239 kB |
| 23 Dec | First load | | 224 kB |

## If you're adding a budget this week

1. Measure the whole first load, and put the limit there.
2. Print the room left on every build, and warn when it gets under 10%.
3. Set the limit close to today's size. A limit with 120 kB of slack won't speak up for months.
4. When it fails, compare module lists before and after. Don't guess from the diff.
5. Don't raise the limit to make a build pass, unless you can name the feature that needs the room.
6. Add limits per page once the first load is under control.

{% casey "tip" %}Not sure which files are in your first load? Open the built app in a private window with the network panel on, and look at the scripts that arrive before anything appears.{% endcasey %}
