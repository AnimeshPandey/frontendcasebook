---
title: "CSS: cascade, specificity and layers"
description: "Which rule wins: origin and importance, then layers, then specificity, then order. What :where changes and why important flips layers."
order: 48
checked: 2026-12-29
sources:
  - name: "MDN, Introducing the CSS cascade"
    url: https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Cascade/Introduction
  - name: "MDN, @layer"
    url: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@layer
  - name: "MDN, :where()"
    url: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Selectors/:where
  - name: "MDN, :is()"
    url: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Selectors/:is
cases: [cascade-layers-important]
book: [176-the-cascade-as-a-function, 70-css-architecture-at-scale]
related: [frontend/stacking-positioning-and-top-layer, frontend/design-handoff-and-tokens]
---

## In brief

When two declarations set the same property on one element, the cascade picks one. Specificity is only one step in it, and not the first.

## How it works

### The order that matters in your own styles

Important declarations beat normal ones. Then cascade layers are compared, then specificity, then which came last. Origins (browser, user, author), inline styles, animations and transitions have their own places in the full list.

### Layers

The first layer declared is the weakest. Styles outside any layer beat every layer. With `!important` both of those turn around: the earlier layer wins, and layered beats unlayered.

### is and where

`:is()` counts as its most specific argument, even when the element matched through a weaker one. `:where()` counts as zero, which makes it useful for defaults that should be easy to override.

## Where it breaks in production

- A library is put in a layer and its `!important` rules now beat yours.
- One `#id` inside `:is()` raises the weight of the whole selector.
- Specificity goes up with every fix until only `!important` works.
- A new unlayered normal rule silently beats the whole layered system.
- Two chunks of CSS load in a different order on another route and the look changes.

## Trade-offs

- Layers make precedence explicit and everyone has to know the order.
- Low specificity defaults are easy to override, including by accident.
- Scoped class names avoid most clashes and make theming from outside harder.

## Interview questions

### Two rules set a color. One has a higher specificity. Does it always win? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** No. Importance and cascade layer are compared first. Specificity decides only between declarations that are level on those.

**Follow-ups**

- What beats a layered rule with an id selector?
- What happens with equal specificity?

**Red flags**

- Reciting point values with no mention of order or importance.

</details>

### How would you bring a third party stylesheet under control? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** Import it into a named layer declared before your own, so your plain selectors win. Then check its `!important` declarations, because in a lower layer they now win over your important ones.

**Follow-ups**

- How do you declare the layer order?
- What if its widget sets inline styles?

**Red flags**

- Copying its selectors and adding more classes.

</details>

### Design the CSS rules for a component library used by many teams. (senior)

<details>
<summary>Answer</summary>

**Strong answer.** Put the library in layers with a documented order, keep selectors low with `:where()`, offer custom properties as the way to change looks, and test an override from outside in the pipeline.

**Follow-ups**

- How do you version a change in precedence?
- What do you do about apps that do not use layers?

**Red flags**

- Promising that nothing will ever clash.

</details>

## Practise

**Exercise.** Guess all four values before running. It needs `npm i playwright` and `npx playwright install chromium`. Save as `cascade.cjs` and run `node cascade.cjs`.

```js
const { chromium } = require('playwright');
const css = `
  @layer base, theme;
  @layer base  { #save.button { color: rgb(200, 0, 0); } }
  @layer theme { button { color: rgb(0, 128, 0); } }
  @layer base  { .flag { outline-color: rgb(200, 0, 0) !important; } }
  .flag { outline-color: rgb(0, 0, 200) !important; }
  nav :is(#main, a) { font-weight: 700; }
  nav a.current { font-weight: 400; }
  footer :where(#main, a) { font-weight: 700; }
  footer a.current { font-weight: 400; }
`;
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent(`<style>${css}</style>
    <button id="save" class="button flag">Save</button>
    <nav><a class="current" href="#">Home</a></nav>
    <footer><a class="current" href="#">Home</a></footer>`);
  console.log(await page.evaluate(() => {
    const style = (selector) => getComputedStyle(document.querySelector(selector));
    return {
      laterLayerWins: style('#save').color,
      layeredImportantWins: style('#save').outlineColor,
      is: style('nav a').fontWeight,
      where: style('footer a').fontWeight,
    };
  }));
  await browser.close();
})();
```

**Expected result.** `laterLayerWins` is green although the red rule has an id. `layeredImportantWins` is red: the layered important rule beats the unlayered one. `is` is `700` and `where` is `400`.
