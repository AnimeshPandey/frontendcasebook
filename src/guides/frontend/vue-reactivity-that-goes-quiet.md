---
title: "Vue: why the screen did not update"
description: "Lost reactivity after destructuring, a watch that never fires, a replaced object and a shallow ref. Run with Vue 3.5."
order: 96
checked: 2026-12-30
sources:
  - name: "Vue, Reactivity fundamentals"
    url: https://vuejs.org/guide/essentials/reactivity-fundamentals.html
  - name: "Vue, Watchers"
    url: https://vuejs.org/guide/essentials/watchers.html
  - name: "Vue, Advanced reactivity APIs"
    url: https://vuejs.org/api/reactivity-advanced.html
  - name: "Vue, Props"
    url: https://vuejs.org/guide/components/props.html
related: [frontend/angular-signals-without-zones, frontend/svelte-runes-that-do-not-update, frontend/fine-grained-signals-and-solid-2]
---

## In brief

Vue knows a value was read because the read goes through a proxy property or a ref. Copy a number or a string out and Vue no longer sees the reads. Most "it did not update" reports are that one rule.

## How it works

### A copy is not connected

```js
import { reactive, toRefs } from 'vue';

const state = reactive({ count: 0 });
const { count } = state;
const { count: countRef } = toRefs(state);
state.count += 1;

console.log(count); // 0
console.log(countRef.value); // 1
```

`count` is a plain number taken at one moment. `toRefs` gives a ref that still points at the property.

### A watch needs something it can ask again

`watch(state.count, callback)` passes a number, and Vue 3.5 warns that it is not a valid source. Pass a function that reads it.

```js
import { reactive, watch, nextTick } from 'vue';

const state = reactive({ count: 0 });
let calls = 0;
watch(() => state.count, () => { calls += 1; });
state.count = 1;
state.count = 2;

console.log(calls); // 0
await nextTick();
console.log(calls); // 1
```

The last two lines show timing. Watchers and the DOM update later, once, however many writes came before. Await `nextTick` before reading the DOM in a test or a handler.

### Shallow means only the top

```js
import { shallowRef, computed, triggerRef } from 'vue';

const list = shallowRef([1]);
const size = computed(() => list.value.length);
console.log(size.value); // 1
list.value.push(2);
console.log(size.value); // 1
triggerRef(list);
console.log(size.value); // 2
```

A `shallowRef` tracks `.value` and nothing under it. Replace the array, or call `triggerRef`.

## Where it breaks in production

- A property is destructured from a reactive object or a store, and the template shows the first value for ever.
- A whole reactive object is assigned over the old one. Effects still watch the old one. Use a ref and assign to `.value`.
- A `watch` on a ref of an object does not fire for a nested change, because it is shallow without `deep`.
- Code after an `await` inside `watchEffect` reads a value that is not tracked, so later changes to it are ignored.
- A destructured prop from `defineProps` is passed to a function as a value. Vue 3.5 keeps destructured props reactive inside the component, and a function still gets a snapshot. Pass a getter.

## Trade-offs

- `ref` works for any value and needs `.value` in script. `reactive` reads nicely and cannot be replaced or destructured freely. Vue suggests `ref` as the main one.
- `deep: true` watching is convenient and walks the whole structure. Watch the one getter you care about when the object is large.
- `shallowRef` saves the cost of proxying big data and moves the duty to notify on to you.

## Interview questions

### Why did the value stop updating after destructuring a reactive object? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** Destructuring a number or a string copies it. The dependency is recorded when the property is read through the proxy, so the copy is never tracked. Keep the object, or use toRefs.

**Follow-ups**

- What about destructuring an array of refs?
- How are destructured props different in 3.5?

**Red flags**

- Saying Vue copies the whole object.

</details>

### A watcher does not run when a nested field changes. Why? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** The watch is shallow for a ref or a getter: it fires when the value is a different one. Watch the nested field with a getter, or pass deep.

**Follow-ups**

- What does deep cost?
- When do old and new point to the same object?

**Red flags**

- Adding deep everywhere without saying why.

</details>

### A test changes state and the DOM assertion still sees the old text. What is going on? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** Vue batches updates and applies them on the next tick. Await nextTick, or use a test helper that waits for the text.

**Follow-ups**

- Why batch at all?
- What does flush post do on a watcher?

**Red flags**

- Adding a timeout of a few seconds.

</details>

## Practise

**Exercise.** A cart is held in a ref. Before running it, write down what each `console.log` prints. It needs `npm i vue` in an empty folder. Save as `cart.mjs` and run `node cart.mjs`.

```js
import { ref, computed, watch, nextTick } from 'vue';

const cart = ref({ items: [{ price: 5, qty: 1 }] });
const { qty } = cart.value.items[0];
const total = computed(() => cart.value.items.reduce((sum, i) => sum + i.price * i.qty, 0));
let saves = 0;
watch(cart, () => { saves += 1; });

cart.value.items[0].qty = 3;
await nextTick();
console.log(qty, total.value, saves);

cart.value = { items: [] };
await nextTick();
console.log(total.value, saves);
```

**Expected result.** It prints `1 15 0`, then `0 1`. The copy of `qty` is old, the computed followed the nested write, and the watcher saw only the replaced object. Now make the save run on the first change too, without `deep`: watch `() => cart.value.items[0]?.qty`, or watch `total`, and say what each of those would miss.
