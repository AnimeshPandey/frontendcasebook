---
title: "Accept messages only from your own frame"
description: "Check who sent a postMessage and what it says before acting on it."
level: mid
topic: security
minutes: 15
order: 82
---

## The task

A page embeds a help widget that asks to be resized. Write `createReceiver({ origin, source, onResize })`. It returns a listener for `message` events. Call `onResize(height)` only when the event comes from that exact `origin` and that `source` window, and the data is `{ type: 'resize', height }` with a height from 0 to 2000. Ignore everything else without throwing.

{% practice 'drills/only-listen-to-your-frame/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

An origin is a whole value. Comparing the start of it lets a longer host name through.

</details>

<details>
<summary>Hint 2</summary>

Another window at the right origin is still the wrong sender. Compare `event.source` too.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Any window that holds a reference to yours can post to it, so the listener is a public endpoint. Check the sender, then check the data as you would a request body. When you post back, name the target origin instead of `*`.

</details>
