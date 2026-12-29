---
title: "Design a modal dialog: focus, closing and the answer it returns"
description: "The dialog element handles focus and the top layer. You still choose where focus starts, what each way of closing means, and when to forget the last answer."
order: 66
checked: 2026-12-29
sources:
  - name: "HTML: the dialog element"
    url: https://html.spec.whatwg.org/multipage/interactive-elements.html#the-dialog-element
  - name: "MDN, the dialog element"
    url: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog
  - name: "WAI-ARIA Authoring Practices: modal dialog"
    url: https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/
cases: [dialog-element-native, focus-trap-modal, modal-scrolls-page-behind, loss-aversion-delete]
book: []
related: [frontend/stacking-positioning-and-top-layer, frontend/focus-and-keyboard]
---

## In brief

A modal asks for attention and blocks everything else until it is closed. Use one when the page cannot continue without an answer, and design each way out of it.

## How it works

### What `showModal()` gives

The dialog goes to the top layer, the rest of the page cannot be reached, Escape closes it and focus returns to where it was before, usually the button. Safari does not focus a clicked button, so focus it yourself before opening. It does not stop the page behind from scrolling in every case, so test that.

### Where focus starts

Put it where the next action should be. For something destructive that is the safe choice. The `autofocus` attribute sets it.

### The answer

A button in a `method="dialog"` form closes the dialog and writes its value to `returnValue`. `close()` with no argument writes nothing, so the old value stays. Set `returnValue` to an empty string before each opening.

### Naming

Give the dialog a name with `aria-labelledby` pointing at its heading, so it is announced as something more than "dialog".

## Where it breaks in production

- A close button calls `close()` and an earlier "delete" is acted on again.
- Focus starts on the destructive button and Enter confirms it.
- The button that opened the dialog is removed, and focus falls to the top of the page.
- A click on the backdrop throws away a half written form.
- A second modal opens over the first and Escape closes the wrong one.

## Trade-offs

- A modal gets an answer and interrupts. An inline panel does neither.
- Light dismiss is quick for harmless content and risky for input.
- The native element needs less code. A custom one needs focus handling, inert content behind and stacking.

## Interview questions

### What does `showModal()` do that `show()` does not? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** It makes the dialog modal: it sits in the top layer above everything, the rest of the page is inert, and Escape closes it. `show()` opens it in place and leaves the page usable.

**Follow-ups**

- Where does focus go?
- How do you style the backdrop?

**Red flags**

- Says they differ only in style.
- Adds a very large z-index instead.

</details>

### A confirm dialog sometimes deletes although the person closed it. Why? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** One dialog is reused and `returnValue` still holds the earlier "delete". The close button calls `close()` with no argument, which leaves it. Clear it before opening.

**Follow-ups**

- Does Escape behave the same in every browser?
- How would a test catch it?

**Red flags**

- Blames a double click.
- Adds a delay.

</details>

### Design a dialog component for a design system. (senior)

<details>
<summary>Answer</summary>

**Strong answer.** Build on the native element, require a label, make the initial focus explicit, return a promise that resolves once per opening, define what Escape and backdrop do for forms with changes, restore focus with a fallback, and test keyboard and screen reader behaviour.

**Follow-ups**

- How do you handle a dialog opened from a dialog?
- What about animation on close?

**Red flags**

- Exposes only an isOpen flag.
- Leaves focus to each caller.

</details>

## Practise

**Exercise.** Predict the four answers, above all the last one. It needs `npm i playwright` and `npx playwright install chromium firefox`. Save as `dialog.cjs` and run `node dialog.cjs`.

```js
const { chromium, firefox } = require('playwright');

const html = `<button id="open">Delete file</button> <a href="#x">a link behind</a>
<dialog id="d"><form method="dialog"><p>Delete it?</p><button value="cancel">Cancel</button><button value="delete">Delete</button></form></dialog>`;

(async () => {
  for (const type of [chromium, firefox]) {
    const browser = await type.launch();
    const page = await browser.newPage();
    await page.setContent(html);
    await page.evaluate(() => {
      document.getElementById('open').onclick = () => document.getElementById('d').showModal();
    });
    const where = () => page.evaluate(() => document.activeElement.textContent.trim() || document.activeElement.tagName);
    await page.click('#open');
    console.log(type.name(), '1. focus on open:', await where());
    const reached = new Set();
    for (let i = 0; i < 6; i++) { await page.keyboard.press('Tab'); reached.add(await where()); }
    console.log(type.name(), '2. the link behind was reached:', reached.has('a link behind'));
    await page.keyboard.press('Escape');
    const state = await page.evaluate(() => {
      const d = document.getElementById('d');
      return `open=${d.open} returnValue=${JSON.stringify(d.returnValue)}`;
    });
    console.log(type.name(), '3.', state, 'focus:', await where());

    // Confirm once, open again, and leave with Escape.
    await page.click('#open');
    await page.getByRole('button', { name: 'Delete', exact: true }).click();
    await page.click('#open');
    await page.keyboard.press('Escape');
    console.log(type.name(), '4. after Escape the second time, returnValue =', await page.evaluate(() => JSON.stringify(document.getElementById('d').returnValue)));
    await browser.close();
  }
})();
```

**Expected result.** Focus opens on `Cancel`, the link behind is never reached, Escape closes and focus returns to `Delete file`. The fourth line differs: Chromium 159 shows an empty string and Firefox 159 still shows `"delete"`, as the standard describes.
