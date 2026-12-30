---
title: "Two deposits, one lost"
description: "Fix an update that reads, waits and writes, so that two at once both count."
level: mid
topic: debugging
minutes: 20
order: 106
---

## The task

A wallet page lets a person add money. When two top ups are sent close together, one of them vanishes, with no error anywhere. The store is slow and has only <code>read()</code> and <code>write(value)</code>. Fix <code>makeAccount(store).deposit</code> so that every deposit counts, each call resolves to the balance after it, and a failed deposit rejects without stopping those that follow.

{% practice 'drills/two-deposits-one-balance/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Write down what each call reads and when. What has the second call read before the first has written?

</details>

<details>
<summary>Hint 2</summary>

Chain each deposit onto the one before it. Catch on the chain, not on what you return.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

JavaScript runs one piece of code at a time, and that does not protect a value across an <code>await</code>: other code runs in the gap. This queue fixes it only for callers of one account object. Two objects, two tabs or two servers need the change made where the data lives, as an atomic increment or a version check, and money should be changed only there.

</details>

Related: [The Seat That Was Sold Twice](/the-seat-that-sold-twice/).
