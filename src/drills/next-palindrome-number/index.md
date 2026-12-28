---
title: "The next palindrome after a number"
description: "Jump to the next palindrome by mirroring, without counting upward."
level: staff
topic: strings
minutes: 25
order: 39
---

## The task

Write `nextPalindrome(n)` for a whole number `n` from 0 up to `10 ** 14`: the smallest palindrome greater than `n`. Do not test every number on the way.

{% practice 'drills/next-palindrome-number/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Mirror the left half over the right. If that is larger than `n`, you are done.

</details>

<details>
<summary>Hint 2</summary>

Otherwise add one to the left half, including the middle digit, and mirror again. All nines is a special case.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Say the three cases: mirroring already wins, the middle must go up, or every digit is nine and the length grows. Adding one to `n` first turns at least into greater than. The limit keeps the arithmetic exact, and beyond the safe integer range you would work on strings.

</details>
