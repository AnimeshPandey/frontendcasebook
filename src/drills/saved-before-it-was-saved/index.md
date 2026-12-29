---
title: "Fix a save that reports success too early"
description: "Wait for every request before saying the work is done."
level: mid
topic: debugging
minutes: 15
order: 89
---

## The task

`saveAll(items, save)` calls `save(item)` for each item. It should resolve with the results in order once every save has finished, and reject if any save fails. Right now it resolves at once with an empty array. Fix it.

{% practice 'drills/saved-before-it-was-saved/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

`forEach` ignores what its callback returns, including a promise.

</details>

<details>
<summary>Hint 2</summary>

Make an array of promises with `map`, then wait for all of them.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

`Promise.all` keeps the order of the input, not the order of finishing, and rejects on the first failure while the other saves carry on. If the screen must say which ones failed, use `Promise.allSettled`. If there are hundreds of items, limit how many run at once.

</details>
