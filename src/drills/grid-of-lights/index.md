---
title: "Light up cells, then watch them go out in reverse"
description: "Track click order, ignore input while playing back and clean up the timers."
level: mid
topic: components
minutes: 30
order: 78
screen: true
---

## The task

Write `mount(root, shape = [[1,1,1],[1,0,1],[1,1,1]], delay = 300)`. Each `1` is a button named `Cell n` (counting from 1, row by row) with `aria-pressed`. A `0` is a gap. Pressing a cell lights it (`aria-pressed="true"`). When all are lit, they go out one every `delay` ms in the reverse of the order they were lit, the first one `delay` ms after the last press. Ignore presses during playback; afterwards it starts again.

{% practice 'drills/grid-of-lights/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Push each lit cell onto a list. Popping gives reverse order.

</details>

<details>
<summary>Hint 2</summary>

A flag marks playback. Pressing a lit cell must not add it twice.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

The order list is the state; reading it back from the page is the fragile way. Ask what happens if the component is removed during playback: the timer should be cleared. Disabling the buttons during playback is clearer to users than ignoring presses silently.

</details>
