---
title: "Estimate the screen: frames, nodes and memory"
description: "Count the time in a frame, the elements a list creates and the memory a picture takes, before choosing how to draw them."
order: 90
checked: 2026-12-30
sources:
  - name: "web.dev, rendering performance"
    url: https://web.dev/articles/rendering-performance
  - name: "Chrome for Developers, avoid an excessive DOM size"
    url: https://developer.chrome.com/docs/lighthouse/performance/dom-size
  - name: "MDN, ImageData data"
    url: https://developer.mozilla.org/en-US/docs/Web/API/ImageData/data
cases: [image-lazy-above-fold]
related: [frontend/memory-leaks-in-the-browser, frontend/design-a-data-table]
---

## In brief

Three sums cover most screen questions. Time in a frame is 1000 divided by the refresh rate. Elements are rows times elements per row. A decoded picture held as 8 bit RGBA takes width times height times four bytes.

## How it works

```js
const frame = (hz) => 1000 / hz;
const elements = (rows, perRow) => rows * perRow;
const decoded = (width, height) => width * height * 4;

console.log(frame(60).toFixed(1), elements(10_000, 6), decoded(4000, 3000)); // 16.7 60000 48000000
```

At 60 Hz a frame is 16.7 ms, and web.dev advises keeping your own work to about 10 ms of it. At 120 Hz the frame is 8.3 ms.

A table row with four cells and one button is six elements. Ten thousand rows are sixty thousand. For scale, Lighthouse before version 13 warned at about 800 nodes in the body and flagged an error at about 1,400. Version 13 replaced that audit with an insight that looks at slow style and layout work instead.

A 4000 by 3000 photo is 48 MB of pixels, whatever its file size. Twelve of them held at once are 576 MB. At 400 by 300 each is 480 kB.

Paste this into the console on a blank page to see what the rows cost on your machine. It times parsing, style and layout, not painting, and it replaces the page's content.

```js
const row = (i) => `<tr><td>${i}</td><td>Order ${i}</td><td>Paid</td><td><button>Open</button></td></tr>`;
const time = (count) => {
  document.body.innerHTML = '';
  document.body.offsetHeight;
  const start = performance.now();
  document.body.innerHTML = `<table>${Array.from({ length: count }, (_, i) => row(i)).join('')}</table>`;
  document.body.offsetHeight;
  return Math.round((performance.now() - start) * 10) / 10;
};
console.log(time(10_000), time(30));
```

On one Mac on 30 December 2026, without throttling, the median of five runs was 247 ms in Chromium 159 and 199 ms in Firefox 159 for ten thousand rows, against about 1 ms for thirty. Your figures will differ. The gap between them is the point.

Thirty is not arbitrary: an 800 px viewport with 40 px rows shows twenty, plus five spare above and below.

## Where it breaks in production

- **Virtual lists remove things people use.** Find in page and printing only see the rows that exist, and a screen reader needs `aria-rowcount` and `aria-rowindex` to know the real size.
- **A phone is slower than your laptop.** Measure with the processor throttled, or on a real device.
- **Memory is more than pixels.** Caches, detached elements and large arrays add to it.

## Trade-offs

Paging is simple, and find in page still works, on the current page only. Virtualising keeps scrolling and costs code and accessibility work. `content-visibility: auto` skips rendering off screen content while leaving it in the document, so the element count stays high. It works on block boxes, not on table rows or cells.

## Interview questions

### How long is a frame at 120 Hz, and how much of it is yours? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** About 8.3 ms, and less than that for your code, since the browser needs part of it for style, layout and paint.

**Follow-ups**

- What happens to an animation that misses it?

**Red flags**

- Saying 16 ms for every screen.

</details>

### A table must show 10,000 orders. What do you do? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Count first: at six elements a row that is 60,000 elements. Ask what people do with them. Usually they filter or search, so paging or a server query fits. If they must scroll the lot, render a window of about thirty rows and set the row count for assistive technology.

**Follow-ups**

- What breaks when rows have different heights?
- How do you keep keyboard focus when a row scrolls away?

**Red flags**

- Reaching for virtualisation before asking what the table is for.

</details>

### A photo gallery reloads the page on older phones. Where do you look? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Estimate decoded size: width times height times four for each picture held. Sixty photos of 4000 by 3000 are close to 3 GB if all are held decoded. Serve sizes that match the slots, load what is near the viewport, release what is far from it, and check in a memory profile.

**Follow-ups**

- Why does the file size on disk not help you?
- What would you set on the img element?

**Red flags**

- Blaming the framework with no figure.

</details>

## Practise

**Exercise.** Run the console snippet with 10,000 and 30, then turn on 4x processor slowdown in DevTools and run it again.

**Expected result.** Both figures rise, and the large one by far more milliseconds. Say which of the two you could run during a scroll.
