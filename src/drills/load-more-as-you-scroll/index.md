---
title: "Load more as you reach the end"
description: "Fetch the next page from an observer, never twice at once, with an end and a retry."
level: staff
topic: components
minutes: 35
order: 73
screen: true
---

## The task

Write `infinite({ list, sentinel, status, loadPage, Observer = window.IntersectionObserver })`. When the sentinel intersects, call `loadPage(n)` (starting at 1), which returns a promise of strings, and append each as an `li`. Only one request at a time. An empty page means the end: set the status to `No more items` and stop observing. On failure set the status to `Could not load` and add a `Retry` button after the list that asks for the same page. Show `Loading` while waiting.

{% practice 'drills/load-more-as-you-scroll/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

A `busy` flag guards against the observer firing again.

</details>

<details>
<summary>Hint 2</summary>

Add one to the page number only after success.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Ask what happens to focus, to the footer nobody can reach and to the position after going back. A very long list needs windowing. If the sentinel is still visible after a page arrives, a real observer does not fire again by itself, so check and continue.

</details>
