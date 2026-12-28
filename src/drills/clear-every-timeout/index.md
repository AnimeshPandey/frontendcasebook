---
title: "Cancel every pending timeout"
description: "Track the timeouts set through an object so that all pending ones can be cancelled."
level: mid
topic: timers
minutes: 20
order: 46
---

## The task

Write `watchTimeouts(scope)`, where `scope` has `setTimeout` and `clearTimeout`. Replace both on `scope` with versions that keep track, and return `{ clearAll, pending, restore }`. `clearAll()` cancels every pending timeout made through `scope` since watching began, `pending()` counts them, and `restore()` puts the original functions back. Callbacks must still get their extra arguments.

{% practice 'drills/clear-every-timeout/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Keep a `Set` of ids. Remove an id when its callback runs or when it is cleared.

</details>

<details>
<summary>Hint 2</summary>

Wrap the callback so you know when it has run.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

A common trick clears every id from 0 up to a fresh one. It depends on ids being small numbers, which holds in browsers and not in Node, and it cancels other people's timers. Tracking your own is the honest answer, and it sees only calls made after you patched.

</details>
