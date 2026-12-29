---
title: "Images and fonts without jumps"
description: "Reserve space for images, load the largest one early, lazy load the rest, and choose what text does while a web font arrives."
order: 50
checked: 2026-12-29
sources:
  - name: "MDN, the img element"
    url: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/img
  - name: "web.dev, Optimize LCP"
    url: https://web.dev/articles/optimize-lcp
  - name: "MDN, font-display"
    url: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@font-face/font-display
  - name: "MDN, size-adjust"
    url: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@font-face/size-adjust
cases: [font-loading-cls, image-lazy-above-fold, lcp-not-hero-image, aspect-ratio-media]
book: [18-images-and-cls, 20-web-vitals]
related: [frontend/performance-round]
---

## In brief

Images and fonts arrive after the HTML. The work is to stop their arrival from moving the page, and to fetch the important ones first.

## How it works

### Reserve the space

Put `width` and `height` on `img`. With CSS such as `height: auto` the browser still uses them as a ratio, so the box has its size before the file arrives.

### Order of fetching

The image that is likely to be the largest paint should be findable in the HTML, not added by script or hidden in a stylesheet, and can carry `fetchpriority="high"`. Do not lazy load it. Use `loading="lazy"` for images further down, and `srcset` with `sizes` so a phone does not download a desktop file.

### Text while a font loads

`font-display` sets how long text stays invisible and whether the font may still swap in later. `swap` shows text at once and can reflow it. `optional` avoids a late swap. Adjusting the fallback with `size-adjust` makes the change smaller.

## Where it breaks in production

- An image has no dimensions and the button under it moves as you tap.
- The hero image is lazy loaded and paints late.
- The hero is a CSS background, found only after the stylesheet.
- A card says `sizes="100vw"` for an image shown at a third of the width.
- A swapped font wraps a heading onto a second line.

## Trade-offs

- Preloading helps the one resource that matters and delays others if used for many.
- `font-display: swap` favours reading early over stability.
- Modern formats are smaller and need a fallback plan for the clients you support.

## Interview questions

### Why add width and height to an image that CSS resizes? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** They give the ratio, so the browser can reserve the right height before the file arrives.

**Follow-ups**

- What if the ratio is unknown?
- What does `aspect-ratio` do?

**Red flags**

- Saying they force the image to that pixel size whatever the CSS says.

</details>

### The largest paint on a product page is slow. Where do you look? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** Split it: time to first byte, the delay before the image is requested, the download, and the delay before it is drawn. Then fix the largest part, often a late discovered or lazy loaded image.

**Follow-ups**

- How do you get this from real users?
- What can block the draw after download?

**Red flags**

- Compressing images before measuring anything.

</details>

### Set an image and font policy for a large site. (senior)

<details>
<summary>Answer</summary>

**Strong answer.** Require dimensions in the image component, generate `srcset` from one source, mark only the hero as high priority, self host and subset fonts, pick `font-display` per use, and put layout shift and largest paint budgets on field data.

**Follow-ups**

- How do you stop regressions?
- What about images users upload?

**Red flags**

- A rule that depends on every author remembering it.

</details>

## Practise

**Exercise.** The picture requests are never answered, so you see the page as it is while loading. It needs `npm i playwright` and `npx playwright install chromium`. Save as `images.cjs` and run `node images.cjs`.

```js
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 400, height: 600 } });
  // The picture never arrives, which is what the page looks like while it loads.
  await page.route('**/*.png', () => {});
  await page.setContent(`<base href="http://example.test/">
    <style>img { max-width: 100%; height: auto; display: block; }</style>
    <img id="bare" src="a.png" alt=""><p id="one">after the first</p>
    <img id="sized" src="b.png" alt="" width="1600" height="900"><p id="two">after the second</p>`,
    { waitUntil: 'domcontentloaded' });
  console.log(await page.evaluate(() => ({
    bare: document.getElementById('bare').getBoundingClientRect().height,
    sized: document.getElementById('sized').getBoundingClientRect().height,
  })));
  await browser.close();
})();
```

**Expected result.** `bare` is `0` and `sized` is `216`: the second image already holds 384 by 216 pixels of the 400 pixel wide page.
