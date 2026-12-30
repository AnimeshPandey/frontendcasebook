---
title: "A wide card that still fits one column"
description: "Let a featured card span two columns without creating a second column where only one fits."
level: mid
topic: page
minutes: 15
order: 118
screen: true
answerFile: answer.css
---

## The task

The featured card spans two columns. On a narrow screen, where only one column fits, the grid makes a second one for it and the other cards are squashed. Make it span two only when two columns fit. The same grid is used in panels of many widths, so the screen width tells you nothing.

{% practice 'drills/a-wide-card-that-fits-one-column/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

<code>span 2</code> in a one column grid does not clip the span. It adds a column.

</details>

<details>
<summary>Hint 2</summary>

Two columns of 200px with a 12px gap need 412px. A container query can ask for that.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

A span that does not fit creates an implicit track. The query has to use the grid's own numbers, two columns and one gap, so keep them together in the stylesheet. <code>grid-column: 1 / -1</code> avoids the extra column but takes the whole row, which is a different design.

</details>

Related: [The Card That Added a Column](/the-card-that-added-a-column/).
