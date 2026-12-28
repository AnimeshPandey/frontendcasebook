---
title: "Load a stylesheet without blocking paint"
description: "Request CSS as non matching media, switch it on when it loads and report failure."
level: staff
topic: page
minutes: 20
order: 64
---

## The task

Write `loadStyle(doc, href)` returning a promise. Add to `doc.head` a stylesheet `link` with `media` `print`, so that it does not block rendering. When it loads, set `media` to `all` and resolve with the link. On error, remove it and reject. A second call for the same `href` returns the same promise, unless the first one failed.

{% practice 'drills/styles-that-do-not-block/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Keep a `Map` from address to promise, one per document.

</details>

<details>
<summary>Hint 2</summary>

Delete the entry in the error handler so that a retry is possible.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Deferring CSS risks a flash of unstyled or moving content, so inline what the first screen needs and defer the rest. The swap needs script, so give a `noscript` fallback in real pages. Written as an `onload` attribute in HTML, a strict Content Security Policy blocks it; setting the handler from a script, as here, is fine.

</details>
