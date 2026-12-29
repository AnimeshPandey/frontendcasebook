---
title: "Allow only links that are safe to open"
description: "Turn a string a user typed into a link, or refuse it."
level: junior
topic: security
minutes: 10
order: 80
---

## The task

A profile page shows a link the user typed. Write `safeHref(value, base)`. It returns the full address when the link is `http`, `https` or `mailto`, resolving a relative one against `base`. It returns `null` for everything else, including a value that is not a valid address.

{% practice 'drills/a-link-you-can-trust/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Do not test the string yourself. `new URL(value, base)` parses it the way the browser will.

</details>

<details>
<summary>Hint 2</summary>

Check `protocol` against the few you allow. A list of allowed values is safer than a list of blocked ones.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

The URL parser removes leading spaces, drops tabs and line breaks anywhere, and lowercases the scheme. So `java\tscript:` is a script address, and a test on the raw string misses it. Parse first, then allow by name.

</details>
