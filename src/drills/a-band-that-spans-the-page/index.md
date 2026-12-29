---
title: "A band that spans the page"
description: "Keep text in a centred column and let one band run the full width, without 100vw."
level: mid
topic: page
minutes: 15
order: 93
screen: true
answerFile: answer.css
---

## The task

The page is a centred column, 400px at most, with at least 16px at each side. One band is meant to run the full width of the page, and on a wide screen it stops at the column. Make the band element itself reach both edges, so that whatever goes inside it can use the width. The page is shown inside panels, so the width of the window tells you nothing.

{% practice 'drills/a-band-that-spans-the-page/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

A negative margin undoes only padding you know about. The space beside a centred column changes with the width.

</details>

<details>
<summary>Hint 2</summary>

Give the grid named lines: a column for the content, and a wider pair of lines, full, that the band can span.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

The common trick is a width of <code>100vw</code> with negative margins. It measures the window, not the container, and where the scrollbar takes up space it can cause sideways scrolling. Named grid lines say what you mean and need no arithmetic.

</details>

Related: [Grid layouts that break](/guides/frontend/grid-layouts-that-break/).
