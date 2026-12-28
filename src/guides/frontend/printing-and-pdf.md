---
title: "Printing and PDF from the browser"
description: "A print stylesheet for invoices and reports, keeping rows and colours intact, and checking the result in a test instead of by eye."
order: 34
checked: 2026-12-28
sources:
  - name: "MDN, Printing"
    url: https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Media_queries/Printing
  - name: "MDN, @page"
    url: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@page
  - name: "MDN, break-inside"
    url: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/break-inside
  - name: "MDN, print-color-adjust"
    url: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/print-color-adjust
  - name: "Playwright, Page API"
    url: https://playwright.dev/docs/api/class-page
cases: [invoice-prints-with-the-menu]
book: []
related: [frontend/what-a-green-build-misses, frontend/deciding-browser-support]
---

## In brief

Sooner or later someone prints your invoice, ticket or report, or saves it as PDF. The screen layout usually prints badly: the navigation comes along, a row splits across two pages, and a highlighted total loses its colour.

## How it works

### A print stylesheet

`@media print` rules apply when printing. `@page` sets the paper size and margins. Save this as `invoice.html`.

```html
<!doctype html>
<meta charset="utf-8">
<style>
  .total { background: #ffd; }
  @page { size: A4; margin: 15mm; }
  @media print {
    nav, button { display: none; }
    tr { break-inside: avoid; }
    .total { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
  }
</style>
<nav>Home / Invoices</nav>
<button type="button" onclick="window.print()">Print</button>
<table><thead><tr><th>Item</th><th>Price</th></tr></thead><tbody id="rows"></tbody></table>
<p class="total">Total: 120.00</p>
<script>
  rows.innerHTML = Array.from({ length: 120 }, (_, i) => `<tr><td>Item ${i + 1}</td><td>1.00</td></tr>`).join('');
</script>
```

`break-inside: avoid` asks the browser to keep a row on one page. It is a request: a row taller than a page still has to split. `print-color-adjust: exact` asks to keep the background that browsers may otherwise drop to save ink.

### Check it without a printer

Playwright can switch the page to print styles and write a PDF. Creating a PDF is supported in Chromium. Save this as `print.mjs`, and run it in a project that has Playwright installed.

```js
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent(readFileSync('invoice.html', 'utf8'));
await page.emulateMedia({ media: 'print' });
console.log('nav', await page.locator('nav').evaluate((el) => getComputedStyle(el).display));
const pdf = await page.pdf({ preferCSSPageSize: true });
console.log('pages', pdf.toString('latin1').match(/\/Type\s*\/Page\b/g).length);
await browser.close();
```

It prints `nav none` and `pages 3`. The page count is a cheap alarm: a change that doubles it is visible in CI. It reads the PDF as text, which is enough for a count and not for checking layout.

## Where it breaks in production

### Content that only exists on screen

A virtualised list prints only the rows that are on screen. Lazy images below the fold may be missing. For print, render the full data, or produce the document on the server.

### A scrolling box

A table inside a box with a fixed height and `overflow: auto` prints only what the box shows. Remove the height and the overflow in the print rules.

### The button calls print too early

If `window.print()` runs before data and fonts have arrived, the reader saves a half empty page. Enable the button when the content is ready.

### Dark theme on paper

Light text from a dark theme can vanish on white paper. Set print colours explicitly.

## Trade-offs

Browser printing is free and follows your HTML, and you do not control the reader's paper, margins or settings. Server side PDF gives the same file to everyone and adds a renderer to run and secure. A canvas or image based export looks exact and loses selectable text and accessibility. For an invoice that must be identical and archived, generate it on the server.

## Interview questions

### A printed page includes the menu and the cookie banner. What do you do? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Add print rules that hide what is not content, then check the layout in print preview: widths, fixed heights, page breaks and colours.

**Follow-ups**

- How do you test this without paper?
- What about a link whose address matters on paper?

**Red flags**

- A separate "print version" page that drifts from the real one.
- Never opening print preview.

</details>

### A long report cuts rows in half. How do you fix it? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Ask for rows and figures not to break inside, repeat the table header by using a real thead, and avoid fixed heights. Then check with real data, including the longest row.

**Follow-ups**

- A single row is taller than a page. What happens?
- Why not add a page break every 30 rows?

**Red flags**

- Counting rows to force breaks.
- Testing only with three rows.

</details>

### Browser print or a PDF service? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Ask what the document is for. If it is a convenience copy, a print stylesheet is enough. If it is a legal or financial record, generate it on the server from the same data, store it, and keep fonts and layout under your control.

**Follow-ups**

- How do you secure a service that renders HTML to PDF?
- What happens to user content inside the template?

**Red flags**

- Screenshots of the page as the invoice.
- Letting the PDF service fetch any URL it is given.

</details>

## Practise

**Exercise.** Add a second heading and table to `invoice.html`. Give the second heading `break-before: page`, so that the heading and its table start on a new page. Run `print.mjs` again.

**Expected result.** The page count goes up, and the second heading is the first thing on its page.
