---
title: "One result that stays card sized"
description: "Keep a single search result the same width as its neighbours would be, instead of stretched across the row."
level: junior
topic: page
minutes: 10
order: 119
screen: true
answerFile: answer.css
---

## The task

Search results sit in as many columns as fit. When only one result comes back, its card stretches across the whole page and looks like a banner. Make a lone result the width it would have with others beside it. Narrow spaces must still not overflow.

{% practice 'drills/one-result-that-stays-card-sized/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

The line is right about how wide a column must be. Look at the word before the comma.

</details>

<details>
<summary>Hint 2</summary>

<code>auto-fit</code> and <code>auto-fill</code> differ only in what happens to columns with nothing in them.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

<code>auto-fit</code> collapses empty columns, so the ones that are left share all the room. <code>auto-fill</code> keeps them. Neither is wrong: a row of three plans may be better stretched. Test with one item, which is where they differ most.

</details>

Related: [Grid layouts that break](/guides/frontend/grid-layouts-that-break/).
