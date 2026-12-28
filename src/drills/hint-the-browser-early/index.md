---
title: "Add resource hints that help"
description: "Create preconnect, preload and prefetch links with the attributes each one needs."
level: staff
topic: page
minutes: 25
order: 63
---

## The task

Write `hint(doc, { kind, url, as, type })` that adds a `link` to `doc.head` and returns it. `preconnect` sets `href` to the origin of `url`. `preload` needs `as` and throws a `TypeError` without it; a `font` preload also sets `crossorigin` to `anonymous`. `prefetch` uses the full `url`. Set `type` when given. Calling again with the same `rel` and `href` returns the existing link.

{% practice 'drills/hint-the-browser-early/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

`new URL(url, doc.baseURI).origin` gives the origin.

</details>

<details>
<summary>Hint 2</summary>

Fonts are fetched in anonymous CORS mode, so the preload must match or the file is fetched twice.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Preconnect pays for a connection you will certainly use, and one for fonts needs `crossorigin` too. Preload is for something this page needs now that the parser finds late. Prefetch is a low priority guess about the next page. Every unused preload competes with what matters, so measure before and after.

</details>
