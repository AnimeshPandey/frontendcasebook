---
title: "Write an announcer that repeats itself"
description: "Make a screen reader hear the same message a second time."
level: mid
topic: accessibility
minutes: 15
order: 86
screen: true
---

## The task

Write `createAnnouncer(root)`. It adds an empty element with `role="status"` and returns `announce(message)`. Each call puts the message in the element within half a second, so that it is announced even when it is the same as the last one, such as `Copied` pressed twice. When calls come close together, only the last is said: a second call 10 ms after the first must replace it.

{% practice 'drills/say-it-again/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Set the same text again and the words stay the same, so a screen reader may say nothing.

</details>

<details>
<summary>Hint 2</summary>

Empty the element, then fill it a moment later. Cancel a fill that is still waiting.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

A live region reports changes, so it has to exist before the message and the text has to change. The pause here is a practical choice, not a number from a standard, and screen readers differ: test with real ones before you rely on it.

</details>
