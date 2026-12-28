---
title: "Every upper and lower case version"
description: "List every way to set the case of the letters in a short string."
level: mid
topic: recursion
minutes: 15
order: 31
---

## The task

Write `cases(text)` that returns every string made by choosing lower or upper case for each letter `a` to `z`, leaving other characters alone. Order: lower before upper, deciding from the left. For `'a1b'` that is `a1b`, `a1B`, `A1b`, `A1B`.

{% practice 'drills/every-case-of-a-word/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Start with one empty string and extend the whole list one character at a time.

</details>

<details>
<summary>Hint 2</summary>

A letter doubles the list. Anything else only appends.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

The output has 2 to the power of the number of letters, so no method can be faster than that. Say so before optimising. For long inputs a generator that yields one at a time keeps memory flat.

</details>
