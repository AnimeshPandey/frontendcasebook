---
title: "Focus and keyboard"
description: "Tab moves between widgets and arrows move inside them. What a modal dialog does with focus, what inert does, and what you still owe."
order: 51
checked: 2026-12-29
sources:
  - name: "WAI-ARIA APG, Developing a keyboard interface"
    url: https://www.w3.org/WAI/ARIA/apg/practices/keyboard-interface/
  - name: "MDN, the dialog element"
    url: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog
  - name: "WAI-ARIA APG, Modal dialog pattern"
    url: https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/
  - name: "MDN, inert"
    url: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/inert
  - name: "WCAG 2.2, Focus Not Obscured (Minimum)"
    url: https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html
cases: [keyboard-trap-escape, focus-visible-not-outline-none, skip-link-first-tab, modal-scrolls-page-behind]
book: [14-selection-and-focus, 21-accessible-patterns]
related: [frontend/testing-with-a-screen-reader, frontend/design-a-combobox, frontend/stacking-positioning-and-top-layer]
---

## In brief

Keyboard users need to see where they are, reach everything, and not lose their place when the page changes.

## How it works

### Two levels of movement

By convention Tab and Shift with Tab move between components, and arrow keys move inside one such as a tab list or a grid. A composite widget keeps one item in the Tab order.

### Modal dialogs

`showModal()` moves focus into the dialog, makes the rest of the page inert and closes on Escape. Choose a sensible first control, with `autofocus` when the default is not it. After closing, check where focus landed.

### inert

The `inert` attribute takes a whole part of the page out of focus and clicks, for a drawer or a step that is off screen.

### Staying visible

WCAG 2.2 asks that the focused item is not entirely hidden by your own content, such as a sticky footer or a cookie bar. `scroll-padding` helps.

## Where it breaks in production

- `outline: none` removes the only sign of where you are.
- A deleted row takes focus with it: focus drops to `body`, and keyboard and screen reader users lose their place.
- A custom modal lets Tab walk into the page behind it.
- A closed menu that is only moved off screen still receives focus.
- A sticky banner covers the focused link.

## Trade-offs

- Native elements bring behaviour free and give less control over looks.
- Roving focus is fewer key presses and more code to get right.
- Moving focus for the user helps after a navigation and annoys when it happens unasked.

## Interview questions

### How do you check a page with only a keyboard? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** Tab through it. Every control is reachable, the order makes sense, focus is always visible, Enter and Space work, and you can get out of anything you got into.

**Follow-ups**

- What about a custom dropdown?
- What does this not catch?

**Red flags**

- Relying only on an automated scanner.

</details>

### A dialog opens. What should focus do, before and after? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** Move into the dialog on opening, stay out of the page behind, and return to a sensible place on closing: usually the opener, or the next logical item if the opener is gone.

**Follow-ups**

- What does `showModal` do for you?
- Where do you focus for a destructive action?

**Red flags**

- Focusing the delete button by default.

</details>

### How would you handle focus on client side navigation? (senior)

<details>
<summary>Answer</summary>

**Strong answer.** Decide one rule: move focus to the new view's heading or main region, update the title, and restore scroll and focus when going back. Test it with a screen reader.

**Follow-ups**

- What should a background refresh do?
- How do you test this in CI?

**Red flags**

- Doing nothing because the URL changed.

</details>

## Practise

**Exercise.** Predict where focus is at each line. It needs `npm i playwright` and `npx playwright install chromium`. Save as `focus.cjs` and run `node focus.cjs`.

```js
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent(`
    <main><button id="open">Delete project</button><a href="#" id="behind">Help</a></main>
    <dialog aria-labelledby="t"><h2 id="t">Delete the project?</h2>
      <form method="dialog"><button id="cancel">Cancel</button><button id="yes">Delete</button></form></dialog>
    <script>
      document.getElementById('open').onclick = () => document.querySelector('dialog').showModal();
    </script>`);
  const focused = () => page.evaluate(() => document.activeElement.id || document.activeElement.tagName);
  await page.focus('#open');
  await page.keyboard.press('Enter');
  console.log('opened:', await focused());
  console.log('behind can take focus:', await page.evaluate(() => {
    document.getElementById('behind').focus();
    return document.activeElement.id === 'behind';
  }));
  await page.keyboard.press('Escape');
  console.log('closed:', await focused());
  await page.evaluate(() => document.getElementById('open').remove());
  console.log('opener removed:', await focused());
  await browser.close();
})();
```

**Expected result.** It prints `opened: cancel`, `behind can take focus: false`, `closed: open` and, after the opener is removed, `opener removed: BODY`.
