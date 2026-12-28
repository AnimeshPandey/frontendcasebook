---
title: "Grid layouts that break"
description: "Why a 1fr column gets wider than its grid, what auto-fit changes, how a span adds columns, and why visual order is not tab order."
order: 42
checked: 2026-12-29
sources:
  - name: "W3C, CSS Grid Layout Module Level 2"
    url: https://www.w3.org/TR/css-grid-2/
  - name: "MDN, repeat()"
    url: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/repeat
  - name: "MDN, Subgrid"
    url: https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Grid_layout/Subgrid
cases: [grid-auto-fr-trap, the-card-that-added-a-column, subgrid-alignment, flex-min-width-zero]
book: [163-flex-item-sizing]
related: [frontend/design-a-data-table, frontend/right-to-left-and-long-text]
---

## In brief

Many grid bugs come from three defaults. A flexible column will not shrink below its content. Placing an item outside the columns you declared creates new ones. Moving an item on screen does not move it in the page.

## How it works

### 1fr has a floor

The specification says `1fr` on its own means `minmax(auto, 1fr)`. The `auto` minimum can be as large as the content. So one long link or file name can make its column wider than the grid.

In a 300 px grid with `1fr 1fr` and one unbroken string of 80 characters in monospace, Chromium 159 gave the first column about 768 px and the second about 10 px. With `minmax(0, 1fr)` and `overflow-wrap: anywhere` on the text, both were 150 px.

### auto-fill keeps empty tracks, auto-fit collapses them

With `repeat(auto-fill, minmax(200px, 1fr))` in a 640 px grid and one item, there are three columns and the item takes the first. With `auto-fit` the two empty columns collapse to zero and the item takes all 640 px.

### A minimum wider than the screen

`minmax(320px, 1fr)` keeps 320 px even when the grid is 280 px wide, so the page scrolls sideways. `minmax(min(320px, 100%), 1fr)` lets the minimum shrink to the grid.

### Spans can add columns

The columns you declare are the explicit grid. An item with `grid-column: span 2` in a grid of one declared column creates a second, implicit column, and every row now has two. `grid-column: 1 / -1` spans the explicit columns only, because negative line numbers count from the end of the explicit grid.

### Placement is visual

`order`, line numbers and named areas change where an item is drawn. By default they do not change the order for the Tab key or for screen readers. The newer `reading-flow` property can change it, and it does not yet work in every major browser. The specification says to use them only for visual reordering. Put the source in the order people should meet it, then lay it out.

### Sharing tracks with children

A nested grid sizes its own tracks. With `subgrid`, a child uses its parent's tracks, which is how titles and buttons in separate cards can line up.

## Where it breaks in production

- A customer's email address has no break point and one dashboard column pushes the others off screen.
- A card grid looks right with twelve items and stretches one card across the page when a filter leaves a single result, because it uses `auto-fit`.
- A promoted card uses `span 2` and on a phone, where there is one column, a narrow extra column appears.
- A design puts the main button first on screen with `order`, and keyboard users reach it last.
- A fixed minimum of 320 px scrolls sideways on a small phone or at high zoom.

## Trade-offs

- `minmax(0, 1fr)` stops the column growing, and the content then needs its own rule: wrap it, or clip it and show the full value somewhere.
- `auto-fit` fills the row, which suits a few large panels. `auto-fill` keeps card widths steady as results change.
- Named areas are easy to read for a page shell and tedious for a list whose length changes.
- `subgrid` lines things up without fixed heights, but ties the child's layout to the parent's tracks.

## Interview questions

### One column of a two column grid is far wider than the other, though both are 1fr. Why? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** `1fr` has an automatic minimum, so a column will not go below its content's minimum size. Something unbreakable is in the wide column. Use `minmax(0, 1fr)` and let the content wrap or scroll.

**Follow-ups**

- What would you do in a flex row instead?
- Which content usually causes it?

**Red flags**

- Adding `overflow: hidden` to the whole page.

</details>

### When do auto-fill and auto-fit look different? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** When there are too few items to fill even the first row, so some columns are empty in every row. `auto-fill` keeps those tracks. `auto-fit` collapses them, and with a `1fr` maximum the items stretch. A partly filled last row looks the same with both.

**Follow-ups**

- Which would you use for search results, and why?

**Red flags**

- Saying one is for rows and the other for columns.

</details>

### A design moves the price above the title on phones. How do you build it? (senior)

<details>
<summary>Answer</summary>

**Strong answer.** First ask what order people should hear and tab through. If the price must be heard first, change the source order, which changes it at every width. If title then price still makes sense read aloud, and nothing focusable changes place, grid placement is fine. Check with the keyboard.

**Follow-ups**

- What breaks if the moved item holds a link?
- How would you catch this in review?

**Red flags**

- Fixing it with positive `tabindex` values.

</details>

### You own a card grid used by six teams. What do you make configurable? (staff)

<details>
<summary>Answer</summary>

**Strong answer.** A minimum card width that is safe on narrow screens, and whether few cards stretch. Not arbitrary column counts, which teams would have to keep right for every screen. Test with one card, many cards and very long text.

**Follow-ups**

- How would a team make one card larger without creating extra columns?
- What goes in the component's tests?

**Red flags**

- Passing the whole `grid-template-columns` string through as a prop.

</details>

## Practise

**Exercise.** Measure the floor under `1fr`. It needs `npm i playwright` and `npx playwright install chromium`. Save as `grid.cjs` and run `node grid.cjs`.

```js
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const overflow of ['visible', 'hidden', 'clip']) {
    await page.setContent(`<div id="g" style="display:grid;width:300px;font:16px monospace;grid-template-columns:1fr 1fr">
      <div style="overflow:${overflow}">${'x'.repeat(80)}</div><div>b</div></div>`);
    console.log(overflow.padEnd(8), await page.$eval('#g', (g) => getComputedStyle(g).gridTemplateColumns));
  }
  await browser.close();
})();
```

**Expected result.** With `visible` and `clip`, the first column is much wider than 300 px and the second is a few pixels. With `hidden`, both are `150px`: a box that can scroll has no content based minimum, and `overflow: hidden` makes such a box. `clip` does not.
