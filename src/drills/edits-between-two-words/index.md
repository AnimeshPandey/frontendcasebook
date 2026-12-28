---
title: "Deletions and insertions between two words"
description: "Count the fewest single character deletions and insertions that turn one word into another."
level: mid
topic: dynamic programming
minutes: 20
order: 29
---

## The task

Write `edits(from, to)` returning `{ deletions, insertions }`, the fewest of each needed to turn `from` into `to`. Only single characters are deleted or inserted; nothing is replaced in place. A character is one code point.

{% practice 'drills/edits-between-two-words/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Whatever you keep must appear in both, in order.

</details>

<details>
<summary>Hint 2</summary>

So find the longest shared subsequence, and subtract its length from each word.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

The step that matters is turning the question into one you know. If replacing a character is allowed as one move, it is edit distance (Levenshtein) and the table changes: say which one the product needs, for example in typo matching.

</details>
