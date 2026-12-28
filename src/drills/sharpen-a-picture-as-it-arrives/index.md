---
title: "Show a small picture, then the sharp one"
description: "Swap a placeholder for the full image only once it has loaded, and survive failure."
level: mid
topic: components
minutes: 20
order: 74
---

## The task

Write `progressive(img, fullSrc, Loader = Image)`. The `img` already shows a placeholder. Give it the class `loading`. Load `fullSrc` in a separate `new Loader()`, with `onload` and `onerror`. On load, set `img.src` to the full address and remove the class. On error, keep the placeholder and replace the class with `failed`. Return `cancel()`, after which neither happens and `loading` is removed.

{% practice 'drills/sharpen-a-picture-as-it-arrives/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Set the handlers before setting `src` on the loader.

</details>

<details>
<summary>Hint 2</summary>

A flag makes late events do nothing after `cancel`.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Blur only while the placeholder shows, and keep the same box size so nothing moves. Offer a retry for a failure that matters. `fetchpriority` and responsive sources often do more for the main image than any placeholder.

</details>
