---
title: "Can a string be split into known words"
description: "Decide whether a string is made entirely of words from a list, without trying every split."
level: mid
topic: dynamic programming
minutes: 15
order: 38
---

## The task

Write `canSplit(text, words)`: true if `text` can be cut into pieces that are all in `words`. Words may be reused. The empty string can be split.

{% practice 'drills/split-into-known-words/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Ask, for each position, whether the text up to there can be split.

</details>

<details>
<summary>Hint 2</summary>

A position is good if some word ends there and starts at a good position.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Recursion without memory is exponential on the last test, which is why it is there. The table is positions times words. To return the split itself, store which word ended at each good position.

</details>
