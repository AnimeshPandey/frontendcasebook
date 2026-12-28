---
title: "Build a responsive picture"
description: "Offer a modern format, several widths and a safe fallback, without moving the page."
level: mid
topic: page
minutes: 20
order: 62
---

## The task

Write `picture({ name, widths, width, height, alt, sizes })` returning a `picture` element. It holds a `source` of type `image/avif` and an `img`. Files are named `<name>-<w>.avif` and `<name>-<w>.jpg`. Both list every width with its `w` descriptor, smallest first, and both get `sizes`. The `img` has `src` set to the largest jpg, plus `alt`, `width`, `height`, `loading` `lazy` and `decoding` `async`.

{% practice 'drills/pictures-for-every-screen/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

`srcset` is a comma separated list of `url 480w` items.

</details>

<details>
<summary>Hint 2</summary>

Sort a copy of the widths as numbers.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

The browser picks from `w` descriptors using `sizes` and the screen density, so a wrong `sizes` downloads the wrong file. Order matters in `picture`: the first matching `source` wins. Width and height give the aspect ratio before the file arrives. Do not use `lazy` for the hero image.

</details>
