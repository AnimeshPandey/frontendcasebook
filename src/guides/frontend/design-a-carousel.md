---
title: "Design a carousel people can control"
description: "Let CSS scroll and snap, keep off screen slides out of the Tab order, never rotate without a stop control, and ask whether a list would do better."
order: 68
checked: 2026-12-29
sources:
  - name: "WAI-ARIA Authoring Practices: carousel"
    url: https://www.w3.org/WAI/ARIA/apg/patterns/carousel/
  - name: "W3C, Understanding Pause, Stop, Hide"
    url: https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html
  - name: "MDN, scroll-snap-type"
    url: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/scroll-snap-type
  - name: "MDN, inert"
    url: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/inert
cases: [scroll-snap-trap, reduced-motion-respect]
book: []
related: [frontend/design-a-tabs-component, frontend/focus-and-keyboard]
---

## In brief

A carousel shows one item of several and hides the rest. That saves space and hides content, so design the controls before the movement.

## How it works

### Scrolling

A horizontal list with `scroll-snap-type: x mandatory` gives touch and trackpad swiping with no script. Buttons call `scrollIntoView` or `scrollBy` for the same positions.

### Hidden slides

A slide that is only scrolled away is still read and still tabbed to. Focusing a link there scrolls the carousel. Mark slides outside the view `inert`, or decide that all of them are a normal scrolling list.

### Rotation

Slides that change by themselves beside other content need a way to pause, stop, hide or slow them, however briefly they run. Put that control first, stop rotating on hover and focus, and respect reduced motion.

### Controls

Real buttons with names such as "Next slide", a visible position such as "2 of 4", and a region with a label.

## Where it breaks in production

- Tab moves into slides nobody can see and the carousel jumps about.
- It rotates while someone is reading or reaching for a button.
- Dots are tiny targets with no name.
- Vertical page scrolling is caught by the carousel on a phone.
- The first image loads late because every slide loads at once.

## Trade-offs

- Scroll snap is little code and limited in looping and effects.
- Looping needs cloned slides, which are read twice unless hidden.
- A grid or list shows everything and takes more room.

## Interview questions

### How would you build a basic one? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** A list in a horizontal scroll container with scroll snap, previous and next buttons that scroll by one slide, and a text position. If the script fails, people can still swipe and scroll.

**Follow-ups**

- What names do the buttons get?
- How do you find the current slide?

**Red flags**

- Moves slides with timers and absolute positions.
- Uses clickable divs.

</details>

### A screen reader user hears all twelve slides and Tab goes through hidden links. Fix it. (mid)

<details>
<summary>Answer</summary>

**Strong answer.** Slides outside the view need to be inert or hidden from both the accessibility tree and focus. Update that as the position changes, and do not hide the one that has focus.

**Follow-ups**

- How do you know which are visible?
- What about two or three per view?

**Red flags**

- Uses only opacity.
- Sets tabindex on the container.

</details>

### Marketing wants auto rotation. What do you ask for? (senior)

<details>
<summary>Answer</summary>

**Strong answer.** A reason, and if it stays: a visible pause control reached first, a stop on hover and focus, no rotation under reduced motion, slides long enough to read, and measurement of whether later slides are seen at all.

**Follow-ups**

- What would you measure?
- What is the cost on a slow phone?

**Red flags**

- Adds it with no control.
- Says accessibility does not apply to banners.

</details>

## Practise

**Exercise.** Two questions. Can you stop a mandatory snap list half way, and what does Tab do to it? It needs `npm i playwright` and `npx playwright install chromium firefox`. Save as `snap.cjs` and run `node snap.cjs`.

```js
const { chromium, firefox } = require('playwright');

const slides = [1, 2, 3, 4].map((n) => `<li>Slide ${n} <a href="#${n}">read ${n}</a></li>`).join('');
const html = `<style>
  ul { display:flex; overflow-x:auto; scroll-snap-type:x mandatory; width:300px; padding:0; margin:0; list-style:none }
  li { flex:0 0 100%; scroll-snap-align:start; height:80px }
</style><ul>${slides}</ul>`;

(async () => {
  for (const type of [chromium, firefox]) {
    const browser = await type.launch();
    const page = await browser.newPage();
    await page.setContent(html);
    const left = () => page.evaluate(() => document.querySelector('ul').scrollLeft);
    await page.evaluate(() => { document.querySelector('ul').scrollLeft = 130; });
    await page.waitForTimeout(600);
    console.log(type.name(), '1. asked for 130, got', await left());
    // Press Tab until the link on the third slide has focus.
    let presses = 0;
    while (presses < 8 && (await page.evaluate(() => document.activeElement.textContent)) !== 'read 3') {
      await page.keyboard.press('Tab');
      presses++;
    }
    await page.waitForTimeout(600);
    console.log(type.name(), '2. reached read 3 by Tab, scrollLeft', await left());
    await browser.close();
  }
})();
```

**Expected result.** Asking for `scrollLeft = 130` ends at `0`, because the position snaps back. Tabbing to the link on the third slide scrolls the list to `600`, in Chromium and Firefox.
