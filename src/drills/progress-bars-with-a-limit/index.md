---
title: "Progress bars, three at a time"
description: "Add bars on demand, fill them in steps and let only a few run at once."
level: staff
topic: components
minutes: 30
order: 66
screen: true
---

## The task

Write `mount(root, { limit, duration })`. A button `Add download` adds a progress bar named `Download n` (counting from 1) at 0. A bar fills in ten equal steps, one every `duration / 10` ms, up to 100. At most `limit` bars fill at once; the others wait in order and start as soon as one finishes. Use an element with role `progressbar` and keep `aria-valuenow` up to date.

{% practice 'drills/progress-bars-with-a-limit/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Keep a queue of waiting bars and a count of running ones.

</details>

<details>
<summary>Hint 2</summary>

A single function starts bars while there is room. Call it after adding and after finishing.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

The same scheduler shape limits uploads or requests. Ask about removing a bar while it runs: its timer must be cleared and its slot freed. In a background tab timers are slowed, so real progress should come from the transfer, not from a clock.

</details>
