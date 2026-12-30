---
title: "A short list that stays short"
description: "Stop the rows of a tall grid panel from stretching when there are only a few of them."
level: junior
topic: page
minutes: 10
order: 120
screen: true
answerFile: answer.css
---

## The task

A panel of fixed height lists notifications. With twenty it looks right. With two, each one stretches to half the panel. Make every row only as tall as its text, at the top of the panel, while a long list still scrolls.

{% practice 'drills/a-short-list-that-stays-short/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

The spare height has to go somewhere. By default the rows that are sized by their content take it.

</details>

<details>
<summary>Hint 2</summary>

<code>align-content</code> says where the rows go when the grid is taller than they are.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

A grid with a height and automatic rows stretches those rows to fill it, because the default <code>align-content</code> behaves as <code>stretch</code> here. <code>align-content: start</code> packs them at the top. Lists look fine with test data that fills them, so try two items and none.

</details>

Related: [Grid layouts that break](/guides/frontend/grid-layouts-that-break/).
