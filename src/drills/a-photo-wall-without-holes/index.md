---
title: "A photo wall without holes"
description: "Fill the gaps that wide tiles leave in a grid, and know what that does to the order."
level: mid
topic: page
minutes: 10
order: 122
screen: true
answerFile: answer.css
---

## The task

A wall of decorative swatches has three columns, and some tiles are two wide. Where a wide tile does not fit at the end of a row, it moves down and leaves a hole. Fill the holes with later tiles without changing the markup.

{% practice 'drills/a-photo-wall-without-holes/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

By default the grid never goes back to fill a space it has passed.

</details>

<details>
<summary>Hint 2</summary>

Look at the values of <code>grid-auto-flow</code>.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

<code>grid-auto-flow: dense</code> lets a later small item fill an earlier hole, so what people see is no longer in the order of the markup. Keyboard and screen reader order follow the markup. Use it where order means nothing, never for steps, search results or anything numbered.

</details>

Related: [Grid layouts that break](/guides/frontend/grid-layouts-that-break/).
