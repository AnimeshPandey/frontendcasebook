---
title: "Turn a feature on for some people"
description: "Decide flags from rules and a stable percentage, so nobody flickers between versions."
level: mid
topic: components
minutes: 25
order: 75
---

## The task

Write `createFlags(config)` returning `{ isOn(name, userId) }`. A flag is `{ off, allow: [ids], percent }`, and every field is optional. Unknown flags are off. `off: true` wins over everything. A listed user is on. Otherwise the user is on for `percent` out of 100, decided by a hash of the flag name and the user id: the same pair always gets the same answer, raising the percentage never turns anyone off, and different flags pick different users.

{% practice 'drills/roll-out-a-feature/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Map each pair to a fixed bucket from 0 to 99 and compare with the percentage.

</details>

<details>
<summary>Hint 2</summary>

Use a steady string hash such as FNV-1a, then mix its bits, or similar flag names give linked buckets. `Math.random` will not do.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

A flag checked only in the browser is not access control. Ask where the decision is made, how it is cached, what happens when the flag service is down and who deletes old flags. For experiments, record who saw which version at the moment they saw it.

</details>
