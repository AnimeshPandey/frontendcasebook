---
title: "Spacing that flips for Arabic"
description: "Replace left and right with logical properties so that a list mirrors correctly in right to left languages."
level: junior
topic: page
minutes: 10
order: 97
screen: true
answerFile: answer.css
---

## The task

The product is being translated into Arabic. With <code>dir="rtl"</code> the text runs the right way, but the accent bar and the spacing stay on the left, on the wrong side of each step. Change the stylesheet so that one set of rules serves both directions. Do not add rules for <code>[dir="rtl"]</code>.

{% practice 'drills/spacing-that-flips-for-arabic/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

CSS can say "the side where a line starts" without saying left or right.

</details>

<details>
<summary>Hint 2</summary>

<code>border-inline-start</code>, <code>padding-inline-start</code> and <code>margin-inline-end</code>.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Logical properties follow the writing direction, so there is nothing to override. Flex and grid already mirror their order. What does not flip by itself: arrows and other pictures with a direction, <code>transform</code> and shadows. Phone numbers and part codes need the opposite care: isolate them with <code>bdi</code> or <code>dir="ltr"</code>, or the surrounding text can reorder them.

</details>

Related: [Logical Properties for RTL-Ready UI](/logical-properties-rtl/).
