---
title: "Signals, and what Solid 2.0 changes"
description: "How fine grained updates work, why reading too early freezes a value, and the batched writes of Solid 2.0."
order: 99
checked: 2026-12-30
sources:
  - name: "Solid 2.0, cheatsheet"
    url: https://github.com/solidjs/solid/blob/next/packages/solid/CHEATSHEET.md
  - name: "TC39, Signals proposal"
    url: https://github.com/tc39/proposal-signals
  - name: "npm, solid-js versions"
    url: https://registry.npmjs.org/solid-js
related: [frontend/vue-reactivity-that-goes-quiet, frontend/angular-signals-without-zones, frontend/svelte-runes-that-do-not-update, frontend/why-a-component-rendered]
---

## In brief

A signal is a value that remembers who read it. When it changes, those readers run again and nothing else does. Solid builds the whole UI from this: a component function runs once, and the small expressions that read signals run again. Solid 2.0 arrived in November 2026 and changes when a write becomes visible.

## How it works

### A write is not visible at once

```js
import { createSignal, flush } from 'solid-js';

const [count, setCount] = createSignal(0);
setCount(1);
console.log(count()); // 0
flush();
console.log(count()); // 1

setCount(count() + 1);
setCount(count() + 1);
flush();
console.log(count()); // 2

setCount((n) => n + 1);
setCount((n) => n + 1);
flush();
console.log(count()); // 4
```

In Solid 2.0.6 a write inside a component body or a root throws in the development build, so write from event handlers and other code outside them. A read returns the last committed value until the queue runs, on the next microtask or at `flush`. When the next value depends on the last, pass a function.

### Effects have two halves

```js
import { createRoot, createSignal, createEffect, flush } from 'solid-js';

const [a, setA] = createSignal(1);
const [b, setB] = createSignal(10);
const got = [];
createRoot(() => {
  createEffect(() => a(), (value) => { got.push(value + b()); });
});
flush();
setB(20);
flush();
console.log(got); // [ 11 ]
setA(2);
flush();
console.log(got); // [ 11, 22 ]
```

The first function tracks. The second does the work and tracks nothing. A read placed in the second half is a bug that only a development warning mentions: here a change to `b` does nothing.

### Reading early freezes the value

```js
import { createSignal, flush } from 'solid-js';

const [name, setName] = createSignal('Asha');
const props = { get name() { return name(); } };
const { name: early } = props;
setName('Ravi');
flush();
console.log(early); // Asha
console.log(props.name); // Ravi
```

Solid passes a prop that can change as a getter like this one. Destructuring calls the getter once. Keep `props.name` where it is used. Solid 2.0 warns about it in development.

A proposal to put signals in JavaScript itself is at stage 1 of TC39. Do not treat it as something you can use.

## Where it breaks in production

- A value is read right after being set, and the old one is sent to the server.
- Two updates in one handler both start from the same read, and one is lost.
- A component destructures its props and stops updating.
- A store is read inside the second half of an effect, so changes to it are ignored.
- Code written for Solid 1 or for React is pasted in. The single function form of `createEffect` is gone in 2.0.

## Trade-offs

- Fine grained updates skip the tree comparison. In exchange, where you read a value changes what updates.
- Batched writes avoid half updated states, and they surprise code that reads back at once. `flush` makes it synchronous and gives up the batch.
- Signals in Angular, Vue refs, Svelte runes and Solid share the idea and differ in timing. Check when a write is visible before porting code.

## Interview questions

### What does it mean that a signal based framework has no re-render? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** The component function runs once. Reads of signals inside the view or an effect subscribe, and only those run again on a change.

**Follow-ups**

- Then where must reads happen?
- What happens to a value read in the component body?

**Red flags**

- Saying signals are just state with another name.

</details>

### You set a signal and log it, and see the old value. In which library, and why? (senior)

<details>
<summary>Answer</summary>

**Strong answer.** Solid 2.0 queues writes and commits them on the next microtask. React also keeps the old value in the running render, for a different reason: the variable belongs to that render.

**Follow-ups**

- How do you compute from the latest value?
- What does flush cost?

**Red flags**

- Fixing it with setTimeout.

</details>

### Why does destructuring props break updates in Solid and not in React? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** React calls the component again with new props. Solid does not, so a value copied out once never changes.

**Follow-ups**

- How do you set a local default from a prop?
- What do Svelte and Vue do here?

**Red flags**

- Saying props are immutable in Solid.

</details>

## Practise

**Exercise.** Two reservations arrive before the screen updates. What is left in stock? It needs `npm i solid-js` in an empty folder. Save as `stock.mjs` and run `node --conditions=browser --conditions=development stock.mjs`. Without the flags Node picks the server build.

```js
import { createSignal, flush } from 'solid-js';

const [stock, setStock] = createSignal(5);
const reserve = (n) => setStock(stock() - n);

reserve(1);
reserve(2);
flush();
console.log(stock());
```

**Expected result.** It prints `3`. Both calls read 5, so the first reservation was lost. Pass a function to `setStock` and it prints `2`.
