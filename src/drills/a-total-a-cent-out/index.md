---
title: "Fix a total that is a cent out"
description: "Add up prices without the errors that binary fractions bring."
level: junior
topic: debugging
minutes: 10
order: 87
---

## The task

`total(lines, discountPercent)` adds `price * quantity` for each line and takes off the discount. Prices and the discount have at most two decimals. It returns results such as `0.30000000000000004`, and fractions of a cent. Fix it: return whole cents, and round half up once, at the end.

{% practice 'drills/a-total-a-cent-out/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Most decimal fractions have no exact binary form. Whole numbers of cents do.

</details>

<details>
<summary>Hint 2</summary>

Turn each price into cents with `Math.round` before you add. A discount such as 64.4 is a binary fraction too.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

The fix is to choose a unit in which the values are whole. Say where you round, because rounding each line and rounding the total can differ. In a real system the server computes the amount charged, and the page only shows it.

</details>
