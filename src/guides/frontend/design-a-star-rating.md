---
title: "Design a star rating: radios first, stars second"
description: "A rating is one choice out of five, so radio buttons give you names and keys. A common CSS trick for filling the stars turns the arrows around."
order: 73
checked: 2026-12-29
sources:
  - name: "WAI-ARIA Authoring Practices: radio group, with a rating example"
    url: https://www.w3.org/WAI/ARIA/apg/patterns/radio/
  - name: "CSS Flexible Box Layout: reordering and accessibility"
    url: https://drafts.csswg.org/css-flexbox/#order-accessibility
  - name: "WCAG 2.2: target size, minimum"
    url: https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html
cases: [the-rating-the-form-never-sent, icon-link-with-no-name, fitts-law-touch-targets, touch-target-44px]
book: []
related: [frontend/forms-that-help, frontend/focus-and-keyboard]
---

## In brief

A rating input asks for one value out of a few. That is what radio buttons are. Build the group first, make it work with a keyboard and a screen reader, and only then make it look like stars.

## How it works

### The group

```html
<fieldset>
  <legend>Your rating</legend>
  <label><input type="radio" name="rating" value="1"><span aria-hidden="true"></span> 1 star</label>
  <label><input type="radio" name="rating" value="2"><span aria-hidden="true"></span> 2 stars</label>
  <!-- 3, 4 and 5 -->
</fieldset>
```

The group is one stop with Tab, and the arrow keys move and select within it. Each choice has a name. If you hide the circles, hide them in a way that keeps them focusable, and draw a clear focus ring on the star.

### Filling the stars

Keep the radios in order, 1 to 5. A star is filled when its own radio is checked, or when a later one is. Change the shape as well as the colour, because forced colours mode replaces your colours:

```css
label span::before { content: "☆"; }
label:has(input:checked) span::before,
label:has(~ label input:checked) span::before { content: "★"; color: orange; }
```

An older trick writes the radios 5 to 1 and flips them with `flex-direction: row-reverse`, so that a sibling selector can reach the lower stars. The arrow keys still follow the order of the HTML, so Right now lowers the rating. The Flexbox specification says not to use the reverse values in place of the right source order.

### Showing a rating

A rating that cannot be changed is not an input. Write it as text, such as "4.3 out of 5 from 210 ratings", and mark the drawn stars as decoration.

### Small stars, clearing, saving

WCAG 2.2 asks for targets of at least 24 by 24 CSS pixels, with some exceptions, and larger is kinder on a phone. A radio group cannot be emptied once chosen, so offer a Clear button if no rating is allowed. Arrow keys select as they move, so do not save on every change: save on submit, or after the person pauses or leaves the group.

## Where it breaks in production

- The stars are reversed with CSS and the arrow keys go the wrong way.
- Five icon buttons with no names are read as "button" five times.
- A rating is saved on each `change`, so moving with arrows posts several ratings.
- Filled and empty stars differ only in colour, and in forced colours mode they can look alike.
- The stars are 16 pixels wide and people hit the neighbour.

## Trade-offs

- Radios give names, keys and form submission for free and need care to style. Buttons are easy to style and you rebuild the rest.
- Half stars show an average well and are hard to pick. Show halves, take whole values.
- Stars are familiar. Words such as "Poor" to "Excellent" say more.

## Interview questions

### Why build a rating from radio buttons? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** It is a single choice from a fixed set. Radios bring a group name from the legend, a name for each choice, arrow keys, and a value in the form.

**Follow-ups**

- What does Tab do?
- How do you hide the circle?

**Red flags**

- Uses clickable spans.
- Hides the inputs with `display: none`, which removes them from the keyboard.

</details>

### A star rating goes down when someone presses Right. Why? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** The radios are written 5 to 1 and reversed with CSS. Arrow keys follow the HTML order and the text direction, and take no notice of `row-reverse`. On a right to left page, Right going down is correct. Write them 1 to 5 and fill the earlier stars with `:has()`.

**Follow-ups**

- What else does reordering with CSS affect?
- How would a test catch this?

**Red flags**

- Intercepts the arrow keys and swaps them.
- Says that keyboard users are rare.

</details>

### Design a rating component used across a product. (senior)

<details>
<summary>Answer</summary>

**Strong answer.** Separate the input from the display. The input is a radio group with a label, a configurable maximum, an optional clear, visible focus, large targets, and states for saving and for failure. It reports a value when the person commits to it. Check right to left pages and forced colours.

**Follow-ups**

- How do you show 4.3?
- What happens if saving fails?

**Red flags**

- One component with a `readonly` flag that keeps the inputs.
- Saves on every arrow press.

</details>

## Practise

**Exercise.** Three stars are chosen and Right is pressed once, in both versions. Predict the chosen value and how many stars are orange. It needs `npm i playwright` and `npx playwright install chromium firefox`. Save as `stars.cjs` and run `node stars.cjs`.

```js
const { chromium, firefox } = require('playwright');

const radios = (order) => order.map((n) => `<label><input type="radio" name="r" value="${n}"><span>★</span> ${n}</label>`).join('');
const versions = {
  reversed: `<style>fieldset { display: inline-flex; flex-direction: row-reverse; } span { color: gray; }
    label:has(input:checked) span, label:has(input:checked) ~ label span { color: orange; }</style>
    <fieldset>${radios([5, 4, 3, 2, 1])}</fieldset>`,
  natural: `<style>span { color: gray; }
    label:has(input:checked) span, label:has(~ label input:checked) span { color: orange; }</style>
    <fieldset>${radios([1, 2, 3, 4, 5])}</fieldset>`,
};

(async () => {
  for (const type of [chromium, firefox]) {
    const browser = await type.launch();
    const page = await browser.newPage();
    for (const [name, html] of Object.entries(versions)) {
      await page.setContent(html);
      await page.check('[value="3"]');
      await page.focus('[value="3"]');
      await page.keyboard.press('ArrowRight');
      const result = await page.evaluate(() => ({
        chosen: document.querySelector('input:checked').value,
        filled: [...document.querySelectorAll('span')].filter((s) => getComputedStyle(s).color === 'rgb(255, 165, 0)').length,
      }));
      console.log(type.name(), name, JSON.stringify(result));
    }
    await browser.close();
  }
})();
```

**Expected result.** The reversed version chooses `2` and fills two stars. The natural order chooses `4` and fills four. Chromium 159 and Firefox 159 agree.
