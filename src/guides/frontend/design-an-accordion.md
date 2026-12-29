---
title: "Design an accordion: headings, buttons and finding hidden text"
description: "Start with details and summary. Know when you need your own buttons, how one panel stays open, and how closed text can still be found."
order: 72
checked: 2026-12-29
sources:
  - name: "MDN, the details element"
    url: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/details
  - name: "HTML: the details element"
    url: https://html.spec.whatwg.org/multipage/interactive-elements.html#the-details-element
  - name: "WAI-ARIA Authoring Practices: accordion"
    url: https://www.w3.org/WAI/ARIA/apg/patterns/accordion/
  - name: "MDN, the hidden attribute"
    url: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/hidden
  - name: "HTML: find in page, details and hidden until-found"
    url: https://html.spec.whatwg.org/multipage/interaction.html#interaction-with-details-and-hidden=until-found
cases: [progressive-disclosure-overload]
book: []
related: [frontend/design-a-tabs-component, frontend/focus-and-keyboard]
---

## In brief

An accordion is a stack of headings that show and hide what is under them. The element for one section already exists. The design questions are whether only one may be open, what a heading is, and whether closed text can still be found.

## How it works

### details and summary

```html
<details name="faq">
  <summary>Delivery</summary>
  <p>Two days.</p>
</details>
```

This opens and closes by mouse and keyboard with no script, and fires `toggle` when it changes. The HTML specification has find in page search the text of a closed `details` as well, and open it on a match. Support differs between browsers, so try it in the ones you care about. Give several the same `name` and only one can be open: opening one closes the others. If the HTML marks two of them `open`, only the first one in the page opens.

### When you write the buttons yourself

The ARIA practices pattern puts a `button` inside a heading. The button carries `aria-expanded`, and `aria-controls` points at the panel. The heading lets screen reader users move from section to section, so keep the level right for the page. Check how your screen readers treat a heading placed inside `summary` before you rely on it.

### Text that is closed but findable

`hidden="until-found"` hides a panel and still lets the browser's find in page, and a link to an id inside it, reveal the text. The browser fires `beforematch` and removes the attribute. Listen for that event and update your button, or it will still say the panel is closed. Where the value is not supported it behaves as plain `hidden`.

## Where it breaks in production

- The server marks two panels of one group open, and only the first is.
- Text in a panel closed with `display: none` or plain `hidden` cannot be found with find in page, so people decide it is not on the page.
- A panel is revealed by a link or a search and the button still says it is closed.
- `aria-expanded` is on the panel instead of the button.
- Opening a panel closes a tall one above it, and the heading you pressed jumps off the screen.

## Trade-offs

- `details` is less code and works before script. Your own buttons give you the heading structure and full control of state.
- One open at a time keeps the page short and stops people comparing two answers.
- Hiding content shortens a page and hides it from anyone who scans.

## Interview questions

### What do you get from details and summary for free? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** Opening and closing by mouse and keyboard, the state exposed to assistive technology, an `open` attribute, a `toggle` event, and grouping with `name`.

**Follow-ups**

- How do you style the marker?
- What happens with script turned off?

**Red flags**

- Rebuilds it with a `div` and a click handler.
- Adds `role="button"` to the `details`.

</details>

### Product asks for only one section open at a time. How? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** Give the `details` elements the same `name`. With your own buttons, keep the open id in one place and derive every `aria-expanded` from it. Check what a link to a closed section does, and keep the pressed heading in view when a panel above closes.

**Follow-ups**

- Can the person close the open one?
- What if two are marked open by the server?

**Red flags**

- Loops over every panel in each click handler.
- Does not think about the scroll jump.

</details>

### Design an accordion for a design system. (senior)

<details>
<summary>Answer</summary>

**Strong answer.** Start from the native element or the button in heading pattern and say which. Let the caller choose one open or many, controlled or not, and set the heading level. Support a link to a section, find in page, server rendering with the same open state as the browser, and motion that respects reduced motion.

**Follow-ups**

- How do you animate to an unknown height?
- What goes in the URL?

**Red flags**

- Fixes the heading level inside the component.
- Renders closed panels only after a click, so search and find cannot see them.

</details>

## Practise

**Exercise.** Predict which section is open at load, which after Returns is clicked, and what a jump to `#answer` does to the hidden panel. It needs `npm i playwright` and `npx playwright install chromium firefox`. Save as `accordion.cjs` and run `node accordion.cjs`.

```js
const { chromium, firefox } = require('playwright');

const html = `<details name="faq" id="one" open><summary>Delivery</summary><p>Two days.</p></details>
<details name="faq" id="two" open><summary>Returns</summary><p>Thirty days.</p></details>
<div id="panel" hidden="until-found"><p id="answer">Refunds take five days.</p></div>
<script>
  window.heard = [];
  document.getElementById('panel').addEventListener('beforematch', () => heard.push('beforematch'));
</script>`;

(async () => {
  for (const type of [chromium, firefox]) {
    const browser = await type.launch();
    const page = await browser.newPage();
    await page.setContent(html);
    const open = () => page.evaluate(() => [...document.querySelectorAll('details')].map((d) => d.open));
    console.log(type.name(), '1. open at load:', await open());
    await page.click('#two summary');
    console.log(type.name(), '2. after clicking Returns:', await open());
    await page.evaluate(() => { location.hash = 'answer'; });
    await page.waitForTimeout(300);
    console.log(type.name(), '3.', await page.evaluate(() => ({ stillHidden: document.getElementById('panel').hasAttribute('hidden'), heard })));
    await browser.close();
  }
})();
```

**Expected result.** At load only Delivery is open, though both are marked `open`. After the click only Returns is. The jump removes `hidden` from the panel and `beforematch` is heard. Chromium 159 and Firefox 159 agree.
