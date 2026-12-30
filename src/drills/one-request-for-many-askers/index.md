---
title: "One request for many callers"
description: "Share a request that is already on its way, and ask again once it has finished."
level: mid
topic: async
minutes: 20
order: 103
---

## The task

Six components on one screen ask for the signed in user, and the network tab shows six requests. Someone added a cache; now the name never updates, and after one failed load it stays broken until a reload. Write <code>share(load)</code>, returning <code>get(key)</code>. Callers that ask for a key while its request is in flight get that request. Once it settles, in success or failure, the next call loads again.

{% practice 'drills/one-request-for-many-askers/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

What is kept in the map after the answer arrives, and after it fails?

</details>

<details>
<summary>Hint 2</summary>

Delete the key in <code>finally</code>.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

This removes duplicate requests and keeps no answer, though a caller who joins just after a save still gets the old one. Keeping answers for a while is a second decision: for how long, what clears them after a save, and whether a failure may be kept at all. Query libraries make both choices for you, so know which ones they made.

</details>

Related: [Server state and client state](/guides/frontend/server-state-and-client-state/).
