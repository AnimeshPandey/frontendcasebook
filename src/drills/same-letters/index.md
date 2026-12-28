---
title: "Are two words anagrams"
description: "Compare letter counts, and be clear about case, spaces and characters outside English."
level: junior
topic: hashing
minutes: 10
order: 14
---

## The task

Write `isAnagram(a, b)` that is true when both use the same letters the same number of times. Ignore case and anything that is not a letter. Letters from any script count.

{% practice 'drills/same-letters/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Count up for one string and down for the other, or sort both.

</details>

<details>
<summary>Hint 2</summary>

`/\p{L}/u` matches a letter in any script.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Sorting is n log n and reads clearly; counting is linear. The stronger point is text: the same accented letter can be one code point or two, which `normalize` settles. Some scripts combine marks with letters, so ask what counts as a letter for the product.

</details>
