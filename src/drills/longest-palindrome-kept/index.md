---
title: "Longest palindrome you can keep"
description: "Find the length of the longest palindrome left after deleting characters."
level: staff
topic: dynamic programming
minutes: 25
order: 26
---

## The task

Write `longestPalindromeLength(text)`: the length of the longest subsequence that is a palindrome. A subsequence keeps order but may skip characters. A character is one code point, so an emoji counts once.

{% practice 'drills/longest-palindrome-kept/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Think about the two ends of a range. If they match, they can both be in the answer.

</details>

<details>
<summary>Hint 2</summary>

It is also the longest common subsequence of the text and its reverse.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Start by saying what the table means, not by writing it. Recursion on both ends is exponential until memoized. The reverse trick is neat, and keeping only one previous row makes the memory linear. Recovering the palindrome itself needs the whole table.

</details>
