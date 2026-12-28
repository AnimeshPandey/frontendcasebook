---
title: "Count the palindromes inside a string"
description: "Count every substring that reads the same both ways by growing outward from each centre."
level: mid
topic: strings
minutes: 15
order: 25
---

## The task

Write `countPalindromes(text)`: the number of substrings that are palindromes, counting by position, so `'aaa'` has 6. Single characters count. Use code units; do not clean the text.

{% practice 'drills/count-palindrome-pieces/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

A palindrome has a centre: a character, or the gap between two.

</details>

<details>
<summary>Hint 2</summary>

Grow from each of the `2n - 1` centres while both ends match.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Checking every substring is cubic. Growing from centres is quadratic with no extra memory. There is a linear method (Manacher), and naming it is enough unless the job is about string processing. Ask whether case and punctuation count.

</details>
