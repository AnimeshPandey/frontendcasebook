---
title: "A traffic light"
description: "Cycle through states with different durations and stop cleanly."
level: junior
topic: components
minutes: 20
order: 76
screen: true
---

## The task

Write `mount(root, times = { red: 3000, green: 2000, yellow: 1000 })`. Show a `status` whose text is `Red`, `Green` or `Yellow`, in that order, starting with red, each for its time in ms, repeating. Return `stop()`, which keeps the current colour. Show colour with more than colour alone.

{% practice 'drills/traffic-light-on-a-timer/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Keep the order in a list and schedule the next change with `setTimeout`.

</details>

<details>
<summary>Hint 2</summary>

Store the timer id so that `stop` can clear it.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Put states and durations in data so that adding one changes no logic. A status that changes every second is noisy for screen reader users, so ask whether it should be announced at all.

</details>
