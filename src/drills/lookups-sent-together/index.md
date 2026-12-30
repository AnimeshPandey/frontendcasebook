---
title: "Send lookups together"
description: "Collect the lookups made in one turn and send them as one request."
level: senior
topic: async
minutes: 25
order: 105
---

## The task

A list of 50 comments makes 50 requests for their authors. The server offers one call for many ids. Write <code>batch(loadMany)</code>, returning <code>load(id)</code>. All calls made before the code yields go out as one <code>loadMany(ids)</code>, each id once, and each caller receives its own value from the returned <code>Map</code>. An id the map does not have rejects that caller only. A failed request rejects every caller.

{% practice 'drills/lookups-sent-together/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Nothing can be sent inside the first call to <code>load</code>: the others have not happened yet. When do they all have?

</details>

<details>
<summary>Hint 2</summary>

Open a queue on the first call and schedule the send with <code>queueMicrotask</code>. Keep each caller's <code>resolve</code> and <code>reject</code>.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

A microtask runs once the current code and the microtasks already queued have finished, before the next task. It catches calls made together, such as all the rows of one render, and adds no visible delay. A call made after waiting for a timer or a request lands in a later batch. Real batchers also split very large lists, and never share a cache between users on a server.

</details>

Related: [The event loop and rendering](/guides/frontend/the-event-loop-and-rendering/).
