---
title: "Load pictures as they come near"
description: "Use an intersection observer to set real sources late, once each, with a fallback."
level: mid
topic: page
minutes: 20
order: 61
screen: true
---

## The task

Each `img` has its real address in `data-src`. Write `lazy(root, Observer = window.IntersectionObserver)`: observe every `img[data-src]` under `root` with a `rootMargin` of `200px`. When one intersects, move `data-src` to `src`, remove `data-src` and stop observing it. If `Observer` is missing, load all at once. Return a function that stops watching.

{% practice 'drills/lazy-load-the-pictures/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

The observer is passed in so that the checks can drive it.

</details>

<details>
<summary>Hint 2</summary>

The callback receives a list of entries. Check `isIntersecting` for each.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

For most pages `loading="lazy"` on the image is enough and needs no script; say so first. Do not lazy load the largest picture at the top, since that delays the main paint. Always set width and height so that loading does not move the page.

</details>
