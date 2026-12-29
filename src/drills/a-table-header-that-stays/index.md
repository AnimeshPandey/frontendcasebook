---
title: "A table header that stays"
description: "Keep the header row and the name column in view while a wide, long table scrolls."
level: mid
topic: page
minutes: 20
order: 94
screen: true
answerFile: answer.css
---

## The task

The table scrolls in both directions inside its box. After a few rows you no longer know which column is which, and after a swipe you no longer know whose row it is. Keep the header row at the top and the names at the left.

{% practice 'drills/a-table-header-that-stays/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

<code>position: sticky</code> goes on the cells, with a <code>top</code> or <code>left</code> to stick at.

</details>

<details>
<summary>Hint 2</summary>

Three layers overlap in the corner. Give them an order with <code>z-index</code>.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Sticky cells stick to the nearest scrolling box, here the wrapper. Each needs an opaque background, or rows show through. Keep the real <code>th</code> elements with <code>scope</code>: they are what names each cell for a screen reader. A scrolling box also has to be reachable by keyboard, so in real markup give the wrapper <code>role="region"</code>, a label and <code>tabindex="0"</code>.

</details>

Related: [The Sticky Header That Would Not Stick](/sticky-header-does-not-stick/).
