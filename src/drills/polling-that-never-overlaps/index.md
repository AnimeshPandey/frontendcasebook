---
title: "Poll until it is done"
description: "Ask for a status again and again, one request at a time, with an end."
level: mid
topic: async
minutes: 20
order: 104
---

## The task

A page waits for a report by asking for its status on an interval. On a slow connection the requests pile up, a report that never finishes is asked about for ever, and an error goes nowhere. Write <code>poll(check, { every, tries })</code>. Ask at once. A value other than <code>undefined</code> is the result. Otherwise wait <code>every</code> milliseconds after the answer and ask again. Ask at most <code>tries</code> times in all, then reject. An error from <code>check</code> rejects.

{% practice 'drills/polling-that-never-overlaps/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

An interval does not know whether the last request has finished.

</details>

<details>
<summary>Hint 2</summary>

A <code>for</code> loop with two <code>await</code>s does the whole job.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

A page needs a way to stop this: pass an <code>AbortSignal</code> and check it before each request and during the wait, or the loop outlives the screen that started it. Stop while the tab is hidden, lengthen the wait as time goes on, and ask whether the server could tell you instead, with server sent events.

</details>

Related: [Cancelling async work](/guides/frontend/cancelling-async-work/).
