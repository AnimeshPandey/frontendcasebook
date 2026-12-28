---
title: "Each position gets the product of the others"
description: "Return, for every index, the product of all other numbers, without dividing."
level: mid
topic: arrays
minutes: 15
order: 19
---

## The task

Write `others(numbers)` that returns a list where position `i` holds the product of every number except `numbers[i]`. Do not use division. Do it in linear time.

{% practice 'drills/product-of-the-others/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

The answer at `i` is (everything to the left) times (everything to the right).

</details>

<details>
<summary>Hint 2</summary>

One pass from the left stores the first part. One from the right multiplies in the second.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Division fails on zeros, which is why it is ruled out. The two passes use no extra list beyond the output. Large products lose precision above the safe integer limit, so mention `BigInt` if the values can be big.

</details>
