---
title: Testing layout by measuring it in a real browser
description: Unit tests can't see a label hanging off the edge of a card. How to write tests that can, and how to stop them failing at random.
date: 2026-12-24T09:30:00+05:30
tags: [testing, vitest, css, charts]
cases: [horizontal-scroll-one-pixel, resize-observer-loop, snapshot-tests-smell]
---

{% casey "tldr" %}Draw each component in a real browser at a few fixed widths, then check the boxes: nothing outside its card, nothing too thin to see. The rules are short. Knowing when the page has stopped moving takes more care, and asking for three matching readings in a row stopped our random failures.{% endcasey %}

At 260 pixels wide, one of our charts had 12 categories and showed the names of 4. Another drew bars 0.8 pixels thick. A third cut the currency sign off its axis numbers.

All the unit tests passed. They checked that the right data reached the chart, and it did.

In October, a teammate built a check that could see these problems. It draws every chart card in a real Chromium at five widths and measures the result. It found all three before it was even merged. I've since added tests for screens I work on, and fixed the check when it began failing at random.

This post builds a small version of it.

## Why the usual tests miss this

Most React tests run in jsdom, which gives you a document and no layout. It knows a label exists. It doesn't know where the label is, or how wide:

```js
const { window } = new JSDOM(
  '<div style="width:260px"><li style="white-space:nowrap;width:900px">Refunded orders</li></div>'
);
window.document.querySelector('li').getBoundingClientRect().width; // 0
```

That element is 900 pixels wide inside a 260-pixel box, and jsdom says 0. Any layout rule you write there will pass.

Comparing screenshots is the other common answer. It does see the problem, along with every colour change, font update and new icon. Somebody has to look at each difference and decide, and after a few weeks people start approving them without looking.

Measuring sits between the two. You write down what must be true ("this label is inside this card") and let a real browser work out the positions.

## Rules that return sentences

Each rule looks at one card and returns a list of problems in words:

```js
export function problems(card) {
  const edge = card.getBoundingClientRect();
  const found = [];
  for (const el of card.querySelectorAll('li, text, button, td, th')) {
    const box = el.getBoundingClientRect();
    const past = Math.round(Math.max(box.right - edge.right, edge.left - box.left));
    if (past > 1) found.push(`"${el.textContent}" is ${past} px outside a ${Math.round(edge.width)} px card`);
  }
  for (const bar of card.querySelectorAll('rect')) {
    const { height } = bar.getBoundingClientRect();
    if (height < 6) found.push(`a bar is ${height} px thick`);
  }
  return found;
}
```

The 1-pixel allowance is for rounding. The test runs the same card at five widths and expects an empty list:

```jsx
for (const width of [260, 320, 390, 460, 736]) {
  test(`the orders card fits ${width} px`, async () => {
    const card = draw(<OrdersCard rows={rows} />, width);
    await settle(card);
    expect(problems(card)).toEqual([]);
  });
}
```

`draw` puts a `div` of that width on the page and renders into it. Pick widths where your card really appears, such as a side panel, a phone and a full column.

Vitest can run this in Chromium with its browser mode:

```js
test: {
  include: ['**/*.layout.test.jsx'],
  browser: { enabled: true, headless: true, provider: playwright(), instances: [{ browser: 'chromium' }] },
},
```

My sample card has a legend with three entries. If I stop the legend from wrapping, this is the result:

```text
× the orders card fits 260 px
× the orders card fits 320 px
✓ the orders card fits 390 px
✓ the orders card fits 460 px
✓ the orders card fits 736 px

"Refunded orders" is 102 px outside a 260 px card
"Refunded orders" is 42 px outside a 320 px card
```

You can fix that from the message alone. Let the legend wrap and all five pass.

{% casey "tip" %}Feed the card awkward data: the longest name you allow, a 12-digit number, a single row, forty rows. A layout test with tidy data mostly proves that tidy data fits.{% endcasey %}

## Then it started failing at random

In its first week, our check failed four times in CI. Three of those changes hadn't touched a chart. A label was outside its card, or a bar was too thin, and I couldn't repeat any of it on my own machine.

The first failure had left a screenshot. In it, the chart sat neatly inside its card.

So the measurement had been taken too early. Our charts resize themselves after they appear: the chart library watches its container with a `ResizeObserver`, then redraws to fit. On a busy CI machine that takes a moment, and for that moment the chart is the wrong size.

We were already waiting. The check took a reading of every box, took another 120 ms later, and went ahead if the two matched and the chart was as wide as its container.

That's a sensible guard, and it has a hole. Some of our charts have two observers. The library uses one to size the drawing, and our own code uses another to decide where labels go. They don't have to finish together. Between the first and the second, the drawing is the right size, the labels are still placed for the old size, and nothing is moving. Two readings taken in that gap match perfectly.

## Three matches in a row

My fix was to ask for more quiet before measuring:

```js
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const shape = (card) =>
  [...card.querySelectorAll('*')]
    .map((el) => el.getBoundingClientRect())
    .map((box) => [box.x, box.y, box.width, box.height].map(Math.round).join(' '))
    .join('|');

export async function settle(card, { matches = 3, every = 120, limit = 6000 } = {}) {
  const started = performance.now();
  let last = shape(card);
  let same = 0;
  while (same < matches) {
    if (performance.now() - started > limit) throw new Error(`still moving after ${limit} ms`);
    await wait(every);
    const next = shape(card);
    same = next === last && !card.querySelector('[data-loading]') ? same + 1 : 0;
    last = next;
  }
}
```

Any change sets the count back to zero. A card that is still loading doesn't count as settled, and a card that never settles fails with a message that says so.

To see the gap on purpose, I gave the sample card two observers and made the second one 200 ms late:

| Matches needed | Time | What it reported |
|---|---|---|
| 1 | 122 ms | "190" is 289 px outside a 320 px card |
| 3 | 608 ms | nothing |

The card is fine in both rows. The first one measured it halfway through.

This can't hide a real problem. A label that truly hangs off the card is still there after three readings. It can't promise anything about an observer that takes a full second, either. It makes the gap much harder to hit, and in the 50 CI runs I looked at in late November, the layout check didn't fail once.

It isn't free. The shortest wait for a card went from 248 ms to 489, and the whole check from 78 seconds to 112.

{% casey "gotcha" %}Two things will trip up a check like this. A spinner or pulsing dot never stops moving, so leave endless animations out of the reading. And web fonts change the width of every label when they arrive, so wait for `document.fonts.ready` first, and ship the font with the app so your laptop and CI lay out text the same way.{% endcasey %}

## It works for more than charts

Once measuring is easy, other rules turn up. Two of mine:

- **A form on a phone.** At 390 pixels, the last of five preset buttons ran off the card, where nobody could press it. Rows also jumped from 28 to 40 pixels tall when you changed mode. The test now checks that the button is inside its card and that a row keeps its height.
- **Names that get cut off.** A long name ends in an ellipsis and should show in full on hover. The test uses a 140-pixel box and a 70-character name, checks that the text really is clipped (`scrollWidth` is larger than `clientWidth`), then hovers and reads the tooltip. A short name must not get one.

Neither could be tested in jsdom without faking the sizes first, and then the test would be checking my fake.

## What it costs, and what it can't see

The check took about 80 seconds when it joined our CI in October. By the end of November it had 765 tests in 53 files and took more than 11 minutes, so we moved it to a nightly run that anyone can also start by hand. A layout break can now wait until the next morning. If you do the same, make sure a failed night reaches a person.

It only knows the rules you wrote, and only at the widths and with the data you give it. It won't tell you that a chart is ugly, that two colours look alike, or that Safari does something different.

## Where to start

1. Pick the component that has broken most often at a narrow width.
2. Draw it in a real browser at three widths, with your longest real label.
3. Write one rule: nothing outside the card. It catches the most and needs the least explaining.
4. Wait for three matching readings before you measure, from the first day.
5. Break the layout on purpose once and check that the message tells you what to fix.
6. Add a rule when a layout bug gets past the ones you have.
