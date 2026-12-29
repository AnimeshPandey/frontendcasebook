---
title: "Return to the page they came from, safely"
description: "Accept a next address after sign in only when it stays on your site."
level: mid
topic: security
minutes: 15
order: 81
---

## The task

After sign in, the app sends the person to the address in `?next=`. Write `safeNext(next, origin)`. It returns the path, query and hash when `next` points at `origin`, and `/` in every other case, including when the path would begin with `//`. The result must never send the browser to another site.

{% practice 'drills/send-them-back-safely/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Compare the parsed `origin`, not the start of the string.

</details>

<details>
<summary>Hint 2</summary>

Then look at what you return. What does a browser do with a path that begins `//`?

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

For `http` and `https`, the URL parser reads a backslash as a slash, so `/\\evil.example` names another host. A check for a leading slash lets it through. The last check is the subtle one: an address can be on your site and still have a path that, used alone, leaves it.

</details>
