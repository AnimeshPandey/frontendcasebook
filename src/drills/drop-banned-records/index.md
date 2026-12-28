---
title: "Drop records that match a ban list"
description: "Filter records by a list of property and value pairs, quickly."
level: junior
topic: arrays
minutes: 10
order: 36
---

## The task

`banned` is a list of `[property, value]` pairs. Write `allowed(records, banned)` returning the records that match none of them. A record matches a pair when it has that property itself and the value is the same by `===`. Keep the order.

{% practice 'drills/drop-banned-records/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

`some` over the pairs, `filter` over the records.

</details>

<details>
<summary>Hint 2</summary>

`Object.hasOwn` ignores inherited properties.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

With many pairs, build a map from property to a set of values so each record is checked in time proportional to the properties banned. `Set` treats `NaN` as equal to `NaN`, unlike `===`, so say which rule you follow if you switch.

</details>
