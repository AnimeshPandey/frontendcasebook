---
title: "Rows that grow with their text"
description: "Give grid rows a minimum height that still grows when the text needs more."
level: junior
topic: page
minutes: 10
order: 121
screen: true
answerFile: answer.css
---

## The task

Tiles are laid out in two columns with rows 80px high, so a short label does not make a thin tile. A long label, a translation or larger text runs out of the bottom and over the tile below. Keep the 80px minimum and let a row grow.

{% practice 'drills/rows-that-grow-with-their-text/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

A row size can have a smallest and a largest value.

</details>

<details>
<summary>Hint 2</summary>

<code>minmax(80px, auto)</code> is never shorter than 80px and as tall as the content needs.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

A fixed row size is a promise about content you do not control. <code>minmax(80px, auto)</code> keeps the floor and drops the ceiling. Test it with a long label and with text alone zoomed to 200%. Short labels can still fit and hide the fault.

</details>

Related: [Grid layouts that break](/guides/frontend/grid-layouts-that-break/).
