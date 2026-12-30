---
title: "Svelte 5 runes: what updates and what does not"
description: "Destructured state, class instances, Map, reads in a timer and exporting a reassigned value. Run with Svelte 5."
order: 98
checked: 2026-12-30
sources:
  - name: "Svelte, $state"
    url: https://svelte.dev/docs/svelte/$state
  - name: "Svelte, $derived"
    url: https://svelte.dev/docs/svelte/$derived
  - name: "Svelte, $effect"
    url: https://svelte.dev/docs/svelte/$effect
related: [frontend/vue-reactivity-that-goes-quiet, frontend/angular-signals-without-zones, frontend/fine-grained-signals-and-solid-2]
---

## In brief

`$state` makes plain objects and arrays into proxies that track each property, all the way down. It stops at anything else. Most surprises come from that limit, or from code that reads a value later.

## How it works

### A destructured number or boolean is a snapshot

```js
let todos = $state([{ done: false }]);
let { done } = todos[0];
todos[0].done = true;

console.log(done); // false
console.log(todos[0].done); // true
```

This is ordinary JavaScript. A destructured object is still the same proxy. Read through the object where you need the live value.

### Classes and Map are not proxied

```js
class Box { n = 0; }
const box = $state(new Box());
const seen = [];
const stop = $effect.root(() => {
  $effect(() => { seen.push(box.n); });
});
flushSync();
box.n = 1;
flushSync();

console.log(seen); // [ 0 ]
stop();
```

The effect ran once. Put `$state` on the class field (`n = $state(0)`) to make it reactive. For `Map`, `Set`, `Date` and `URL`, Svelte ships reactive versions in `svelte/reactivity`. An effect reading the size of a `$state(new Map())` did not run again after `set`.

### Only synchronous reads are tracked

```js
let color = $state('red');
let size = $state(1);
const seen = [];
const stop = $effect.root(() => {
  $effect(() => {
    const now = color;
    setTimeout(() => seen.push(now + size), 0);
  });
});
flushSync();
await new Promise((r) => setTimeout(r, 10));
size = 2;
flushSync();
await new Promise((r) => setTimeout(r, 10));

console.log(seen); // [ 'red1' ]
stop();
```

`size` is read inside the timer, so changing it does not run the effect again. Read it before the timer starts.

### A reassigned value cannot be exported

`export let count = $state(0)` in a `.svelte.js` file, with `count += 1` elsewhere in it, fails to compile with `state_invalid_export`. The compiler works one file at a time, so an importer would not know to unwrap it. Export an object and change its property, or export a getter.

## Where it breaks in production

- A list item is destructured into a variable and the checkbox keeps the old state.
- A class from a library is put in `$state`, and nothing updates when its fields change.
- A `Map` of selected rows is kept in `$state` and the count on screen never moves. Use `SvelteMap`.
- An effect fetches with a value it reads after `await`, so changing that value does not fetch again.
- An effect writes state that other code should have derived with `$derived`, and the two drift or loop.

## Trade-offs

- Deep proxies make `push` work and have a cost on large data. `$state.raw` skips it and you replace the value to update.
- A class with `$state` fields reads well and needs care with `this` in event handlers.
- Svelte calls `$effect` an escape hatch. Derive what you can, and keep effects for the outside world.

## Interview questions

### Why does updating a field of a class instance not update the page? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** Class instances are not proxied. Declare the field with $state inside the class, or hold plain objects.

**Follow-ups**

- What about a Map?
- How does $state.raw differ?

**Red flags**

- Reassigning the variable by hand after every change.

</details>

### An effect does not re-run when a value used in a setTimeout changes. Why? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** Dependencies are recorded while the effect runs synchronously. A read in a later callback is not seen. Read it first and pass it in.

**Follow-ups**

- What does untrack do?
- What does the returned function of an effect do?

**Red flags**

- Adding a second effect that calls the first.

</details>

### How would you share a counter between two components? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** In a .svelte.js module, export an object in state and change its property, or export functions that read and write it. A reassigned exported variable does not compile.

**Follow-ups**

- Why can the compiler not handle it?
- When is context better than a module?

**Red flags**

- Using a global on window.

</details>

## Practise

**Exercise.** Write down what it prints first. It needs `npm i svelte` in an empty folder. Save the first block as `picked.js` and the second as `run.mjs`, then run `node --conditions=browser run.mjs`.

```js
import { flushSync } from 'svelte';

let items = $state([{ qty: 1 }]);
let { qty } = items[0];
let total = $derived(items.reduce((sum, i) => sum + i.qty, 0));
const picked = $state(new Map());

const seen = [];
$effect.root(() => {
  $effect(() => { seen.push(picked.size); });
});
flushSync();
items[0].qty = 3;
picked.set('a', true);
flushSync();

console.log(qty, total);
console.log(seen, picked.size);
```

```js
// run.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { compileModule } from 'svelte/compiler';

const source = readFileSync('picked.js', 'utf8');
writeFileSync('picked.out.mjs', compileModule(source, { filename: 'picked.svelte.js' }).js.code);
await import('./picked.out.mjs');
```

**Expected result.** It prints `1 3`, then `[ 0 ] 1`. The map has one entry and the effect never heard about it. Import `SvelteMap` from `svelte/reactivity`, use it in place of `$state(new Map())`, and the second line becomes `[ 0, 1 ] 1`.
