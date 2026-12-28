---
title: "Is it a palindrome"
description: "Compare from both ends, ignoring case, spaces and punctuation."
level: junior
topic: strings
minutes: 8
order: 32
---

## The task

Write `isPalindrome(text)`: true if the letters and digits read the same both ways, ignoring case. Letters and digits from any script count. Everything else is ignored, including combining marks that are written as their own code point.

{% practice 'drills/reads-the-same-both-ways/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Remove what does not count first, or skip it with two pointers.

</details>

<details>
<summary>Hint 2</summary>

`/[^\p{L}\p{N}]/gu` matches what is neither a letter nor a digit.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Cleaning into a new string is linear and clear. Two pointers that skip ignored characters use constant memory, which is the usual follow up. Ask what an empty or punctuation only input should return.

</details>
