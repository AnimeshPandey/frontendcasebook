---
title: "In what order does this log"
description: "Order ten lines across synchronous code, promises, await and a timer."
level: mid
topic: output
minutes: 10
order: 34
---

## The task

Fill `output` with the ten letters in the order they are logged.

```js
log('a');
setTimeout(() => log('b'), 0);
Promise.resolve().then(() => log('c')).then(() => log('d'));
queueMicrotask(() => log('e'));
(async () => { log('f'); await null; log('g'); })();
new Promise((resolve) => { log('h'); resolve(); }).then(() => log('i'));
log('j');
```

{% practice 'drills/what-logs-first/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Everything synchronous runs first, including a promise executor and an async function up to its first `await`.

</details>

<details>
<summary>Hint 2</summary>

Then the microtasks in the order they were queued. A `then` on a pending promise queues only when that promise settles.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Narrate the queue as you go: c, e, g and i are queued during the synchronous run, d only after c finishes, and the timer waits until the microtask queue is empty. The same reasoning explains why a long chain of microtasks can delay a click.

</details>
