---
title: "CSS: stacking contexts and the top layer"
description: "Why z-index 1000 can lose to z-index 2, which properties start a new stacking context, and what the top layer solves."
order: 49
checked: 2026-12-29
sources:
  - name: "MDN, Stacking context"
    url: https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Positioned_layout/Stacking_context
  - name: "MDN, Popover API"
    url: https://developer.mozilla.org/en-US/docs/Web/API/Popover_API
  - name: "MDN, the dialog element"
    url: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog
cases: [z-index-stacking-context, dropdown-z-index-war, the-menu-that-opened-off-the-edge]
book: [03-critical-rendering-path]
related: [frontend/cascade-specificity-and-layers, frontend/focus-and-keyboard]
---

## In brief

`z-index` compares elements only inside the same stacking context. A child cannot rise above something that its parent's stacking context sits below.

## How it works

### What starts a context

Among others: an `absolute` or `relative` element with a `z-index` other than `auto`, any `fixed` or `sticky` element, `opacity` below 1, `transform`, `filter`, `contain: layout` or `paint`, a flex or grid item with a `z-index`, and `isolation: isolate`.

### Inside and outside

A context is painted as one unit in its parent. A `z-index` of 1000 inside it means nothing to the outside.

### The top layer

A modal dialog opened with `showModal()` and an open popover are drawn above the page, whatever contexts their ancestors create.

## Where it breaks in production

- A menu goes behind the next card after someone adds a fade to the card.
- A hover animation with `transform` changes which element is on top while it runs.
- Numbers grow to 999999 and still lose.
- A tooltip is clipped by a parent with `overflow: hidden`.
- A portal fixes the stacking and breaks an assumption about where events and styles come from.

## Trade-offs

- The top layer ends the z-index fight. Positioning next to the opener still needs work.
- `isolation: isolate` keeps a component's numbers private, which also means its children cannot escape it.
- A short named scale of z-index values is easier to reason about than free numbers.

## Interview questions

### What does z-index need in order to do anything? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** A positioned element, or a flex or grid item. Even then it only orders things within one stacking context.

**Follow-ups**

- What is `auto`?
- Which paints first with equal values?

**Red flags**

- Adding more nines.

</details>

### A dropdown with z-index 1000 renders under a header with z-index 10. Debug it. (mid)

<details>
<summary>Answer</summary>

**Strong answer.** Walk up from the dropdown and find the ancestor that starts a context, such as one with `transform` or `opacity`. Compare that ancestor with the header. Fix the context or move the dropdown to the top layer.

**Follow-ups**

- How do you find it in DevTools?
- When is a portal the better answer?

**Red flags**

- Changing the header to -1.

</details>

### How should a design system handle overlays? (senior)

<details>
<summary>Answer</summary>

**Strong answer.** Use `showModal()` and popover so overlays go to the top layer, keep a small documented scale for the rest, and test nested cases: a menu inside a dialog, a toast during a modal.

**Follow-ups**

- What still needs script?
- How do you handle focus for each?

**Red flags**

- One global z-index file with no rules about contexts.

</details>

## Practise

**Exercise.** The menu has `z-index: 1000` and the banner 2. It needs `npm i playwright` and `npx playwright install chromium`. Save as `stacking.cjs` and run `node stacking.cjs`.

```js
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent(`<style>
    div { position: absolute; top: 0; left: 0; width: 100px; height: 100px; }
    #card { z-index: auto; position: static; }
    #menu { z-index: 1000; }
    #banner { z-index: 2; }
  </style>
  <div id="card"><div id="menu">menu</div></div>
  <div id="banner">banner</div>`);
  const top = () => page.evaluate(() => document.elementFromPoint(50, 50).id);
  console.log('plain card:', await top());
  // Any one of these makes the card a stacking context.
  for (const rule of ['opacity: 0.99', 'transform: translateZ(0)', 'isolation: isolate']) {
    await page.evaluate((r) => document.getElementById('card').setAttribute('style', r), rule);
    console.log(rule + ':', await top());
  }
  await browser.close();
})();
```

**Expected result.** `plain card` prints `menu`. With each of `opacity: 0.99`, `transform: translateZ(0)` and `isolation: isolate` on the card it prints `banner`.
