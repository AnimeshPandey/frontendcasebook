---
title: "Design a chart: empty data, bad data and no sight"
description: "Drawing bars is the short part. A chart also has to survive missing values and a huge series, and give the same information to someone who cannot see it."
order: 82
checked: 2026-12-30
sources:
  - name: "WAI tutorial: complex images"
    url: https://www.w3.org/WAI/tutorials/images/complex/
  - name: "WCAG 2.2: use of colour"
    url: https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html
  - name: "WCAG 2.2: non-text contrast"
    url: https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html
cases: [the-desk-map-with-no-desks, chart-soft-on-sharp-screens, click-misses-after-zoom, the-chart-that-downloaded-black]
book: []
related: [frontend/design-a-data-table, frontend/moving-work-off-the-main-thread]
---

## In brief

Start with the question the chart answers, then pick the form. Before drawing, decide what appears with no data, one point, a gap, all zeros and a very long series. Give the same information as text.

## How it works

### Data first

Clean the series in one place, before any drawing code sees it. Say what a missing value means: a gap in a line is different from a zero. Work out the scale from the numbers that are present, and handle a maximum of zero on purpose.

### SVG or canvas

SVG elements are part of the page. They can be styled, labelled and focused, and very many of them make the page slow. A canvas draws many points cheaply and is one picture to a screen reader and to the keyboard, so names, focus and hit testing are yours to build. A canvas also needs its pixel size set for sharp screens.

### The same information as text

A complex image needs a short description that names it and a longer one that carries what it shows. For a chart, that can be a sentence with the main point and a table of the numbers, on the page or behind a button. The table also serves people who want to copy a figure.

### Colour, contrast and labels

Do not let colour be the only difference between series. Label lines at their ends, or add patterns or shapes. Parts of a graphic needed to understand it need a contrast of at least 3 to 1 with what is next to them. A bar chart starts at zero, because people compare the lengths.

### Details on demand

A tooltip that appears only under a mouse pointer hides the numbers from keyboard and touch users. Give the chart one stop with Tab and move between points with the arrow keys. Let a tap or a drag pick the nearest point. Show the value in the same place for all three.

## Where it breaks in production

- One missing value turns every bar into nothing.
- A week with no sales divides zero by zero.
- A large series is spread into `Math.max` and throws.
- Two series differ only in red and green.
- The canvas is soft on a phone, or clicks land beside the point after zooming.
- The chart is drawn while its box is hidden and has no width.

## Trade-offs

- A library gives axes, scales and responsiveness, and adds weight. A few bars need only CSS or a small SVG.
- Sampling a long series draws fast and can hide the spike someone is looking for. Keep the minimum and maximum of each bucket.
- Animation shows change between views and delays reading. Respect reduced motion.

## Interview questions

### What does the chart show when there is no data? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** A message that says why, such as "No orders in this period", with a way forward. Not an empty frame, not a spinner that never ends and not zeros that were never measured. Loading, empty and failed are three different screens.

**Follow-ups**

- What if only some days are missing?
- What if every value is zero?

**Red flags**

- Draws axes with `NaN` on them.
- Treats missing as zero without saying so.

</details>

### SVG or canvas for this chart? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** Ask how many marks there are and what people do with them. A few hundred with labels and focus suit SVG. Many thousands suit canvas, with a separate text version and your own hit testing. Say what you would measure before deciding.

**Follow-ups**

- How do you make a canvas sharp on a dense screen?
- How does a keyboard user read a value?

**Red flags**

- Chooses by habit.
- Says canvas cannot be made accessible and stops there.

</details>

### Design a dashboard chart over a million points. (senior)

<details>
<summary>Answer</summary>

**Strong answer.** The screen has a few thousand columns at most, so send or compute a summary per column, keeping minimum and maximum. Fetch finer detail on zoom. Do the work off the main thread. Cancel stale requests when the range changes, and say what resolution is on screen.

**Follow-ups**

- Where do you do the summarising?
- What does the export contain?

**Red flags**

- Sends every point to the browser.
- Averages spikes away without saying.

</details>

## Practise

**Exercise.** Predict what this short bar height function gives for a quiet week, for one gap and for 200,000 points. Save as `chart.mjs` and run `node chart.mjs`.

```js
const heights = (values, box = 100) => {
  const max = Math.max(...values);
  return values.map((v) => (v / max) * box);
};

console.log('a quiet week   ', heights([0, 0, 0]));
console.log('no data        ', Math.max(...[]));
console.log('one gap        ', heights([4, undefined, 2]));
try {
  heights(new Array(200_000).fill(1));
  console.log('200,000 points  drawn');
} catch (error) {
  console.log('200,000 points ', error.name, error.message);
}
```

**Expected result.** In Node 24.24.0:

```
a quiet week    [ NaN, NaN, NaN ]
no data         -Infinity
one gap         [ NaN, NaN, NaN ]
200,000 points  RangeError Maximum call stack size exceeded
```

One missing value spoils all three bars, not just its own. Find the maximum from the numbers that are there, with a loop, and guard a maximum of zero. Keep every position and draw a missing value as a gap, so that later bars stay on their own days. A `null` from JSON is quieter and worse: it divides to 0 and looks like a real zero. The length at which spreading fails depends on the engine.
