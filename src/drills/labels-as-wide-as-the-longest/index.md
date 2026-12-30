---
title: "Labels as wide as the longest one"
description: "Size a form label column to its longest label and give the rest of the width to the fields."
level: mid
topic: page
minutes: 15
order: 115
screen: true
answerFile: answer.css
---

## The task

The form gives half its width to the labels, so there is a wide gap before each field. Make the label column exactly as wide as the longest label, and let the fields have the rest. The words will be translated, so no fixed widths. It must still fit in 240px.

{% practice 'drills/labels-as-wide-as-the-longest/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

A track can be sized by its content.

</details>

<details>
<summary>Hint 2</summary>

A text input has a default width that acts as a minimum. Something has to let it get smaller: the track, the input, or both.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

<code>max-content</code> makes one column for all the labels, so they line up however long they get in another language. A form with very long labels is better stacked, label above field, which is worth saying in a review.

</details>

Related: [Grid layouts that break](/guides/frontend/grid-layouts-that-break/).
