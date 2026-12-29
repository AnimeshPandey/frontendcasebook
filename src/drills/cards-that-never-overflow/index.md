---
title: "Cards that never overflow"
description: "A card grid that fills the row when there is room and shrinks to one column without spilling out."
level: junior
topic: page
minutes: 10
order: 90
screen: true
answerFile: answer.css
---

## The task

The dashboard shows cards in as many columns as fit, each at least 220px wide, sharing the row equally. In a panel narrower than 220px they spill out of the side. Fix the grid so that it still fills wide rows and never overflows a narrow one. No media queries: the grid sits in panels of many widths.

{% practice 'drills/cards-that-never-overflow/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

The minimum in <code>minmax()</code> is what overflows. It does not have to be a fixed length.

</details>

<details>
<summary>Hint 2</summary>

<code>min(100%, 220px)</code> is 220px when there is room and the whole row when there is not.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

<code>auto-fill</code> keeps empty columns, so three cards in a wide row stay card sized. <code>auto-fit</code> collapses them and the cards stretch. Say which the design needs before picking one, and check the grid with one card as well as with many.

</details>

Related: [Grid layouts that break](/guides/frontend/grid-layouts-that-break/).
