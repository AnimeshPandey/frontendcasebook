---
title: "Angular signals: what tells the screen to update"
description: "Why a field set in a timer stays stale without zones, why a mutated array does not notify, and what a computed or effect tracks."
order: 97
checked: 2026-12-30
sources:
  - name: "Angular, Signals"
    url: https://angular.dev/guide/signals
  - name: "Angular, Effects"
    url: https://angular.dev/guide/signals/effect
  - name: "Angular, Zoneless"
    url: https://angular.dev/guide/zoneless
  - name: "Angular, Skipping component subtrees"
    url: https://angular.dev/best-practices/skipping-subtrees
related: [frontend/vue-reactivity-that-goes-quiet, frontend/svelte-runes-that-do-not-update, frontend/fine-grained-signals-and-solid-2]
---

## In brief

Since Angular 21 new applications are zoneless by default, and since 22 components are OnPush by default. A timer finishing is not a reason to check the screen. Angular has to be told, and writing a signal that the template reads is the usual way.

## How it works

### A plain field is silent

```ts
import { Component, signal } from '@angular/core';

@Component({
  selector: 'app-root',
  template: '<p>{{ plain }}</p><p>{{ status() }}</p>',
})
export class App {
  plain = 'loading';
  status = signal('loading');

  finish() {
    setTimeout(() => { this.plain = 'done'; }, 0);
  }
}
```

In Angular 22.3.4, zoneless and with the default change detection, calling `finish` left the first paragraph saying loading, though the field said done. Setting `status` later updated both paragraphs, because the view was checked and read everything again. This is why such a bug looks random.

The notifications Angular lists are: a signal read in a template changes, a template or host listener runs, `markForCheck` is called (the async pipe does it), `ComponentRef.setInput`, and attaching a view already marked dirty.

### A signal compares by reference

```ts
import { signal, computed } from '@angular/core';

const items = signal([1]);
const count = computed(() => items().length);
console.log(count()); // 1

items.update((list) => { list.push(2); return list; });
console.log(items().length, count()); // 2 1

items.update((list) => [...list, 3]);
console.log(count()); // 3
```

The default equality is `Object.is`. The same array is the same value, so nothing is told.

### Dependencies are what was read last time

```ts
import { signal, computed } from '@angular/core';

const open = signal(false);
const name = signal('Asha');
let runs = 0;
const label = computed(() => { runs += 1; return open() ? name() : 'hidden'; });

label();
name.set('Ravi');
label();
console.log(runs); // 1
open.set(true);
console.log(label()); // Ravi
```

While `open` is false, `name` is not read and a change to it does nothing. That is correct, and it surprises people who log inside a computed.

## Where it breaks in production

- A value set in a `setTimeout`, a promise or a socket message is a plain field, so the screen stays stale until something else happens.
- An array or object inside a signal is mutated in place. Code that reads the signal sees the new content, and computed values keep the old answer.
- A signal is read after `await` inside an effect. The reactive context is only active for synchronous code, so it is not tracked. Read it before the await.
- An effect is used to copy one signal into another. Angular advises against it: use `computed`, or `linkedSignal` when the value can also be set.
- A test expects the effect to have run on the next line. Effects run asynchronously, during change detection.

## Trade-offs

- New arrays on every change are simple and cost a copy. A custom `equal` can save renders and can also hide a real change if it is wrong.
- `markForCheck` fixes a plain field without rewriting the component. With a signal, the type itself shows that the screen depends on the value.
- zone.js with the old eager checking hid these mistakes by checking after most async work. A component that is OnPush stays stale even with zone.js, so say what changed.

## Interview questions

### A spinner never goes away although the data arrived. The app is zoneless. Where do you look? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** How the flag is stored. If it is a plain field set in a callback, nothing notified Angular. Make it a signal, or call markForCheck.

**Follow-ups**

- Why does it sometimes appear after a click?
- Would zone.js have saved it? Only if that component and every component above it use eager change detection.

**Red flags**

- Calling detectChanges on a timer.

</details>

### You push to an array held in a signal and the total does not change. Why? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** The reference is the same, so the signal is equal to what it was. Return a new array.

**Follow-ups**

- What does the equal option do?
- Is the template list updated?

**Red flags**

- Saying signals cannot hold arrays.

</details>

### When would you use an effect, and when not? (senior)

<details>
<summary>Answer</summary>

**Strong answer.** For work outside the signal graph, such as logging, storage or a third party widget. Not for deriving state, where computed or linkedSignal is exact and runs on demand.

**Follow-ups**

- How do you clean up?
- What does untracked change?

**Red flags**

- Chaining effects to keep fields in step.

</details>

## Practise

**Exercise.** Write down the three lines before running it. It needs `npm i @angular/core` in an empty folder. Save as `cart.mjs` and run `node cart.mjs`.

```js
import { signal, computed } from '@angular/core';

const items = signal([{ price: 5, qty: 1 }]);
let runs = 0;
const total = computed(() => {
  runs += 1;
  return items().reduce((sum, i) => sum + i.price * i.qty, 0);
});

console.log(total(), runs);
items.update((list) => { list[0].qty = 3; return list; });
console.log(total(), runs);
items.update((list) => [...list]);
console.log(total(), runs);
```

**Expected result.** It prints `5 1`, `5 1`, then `15 2`. The first update changed the data and told nobody. The second told Angular and changed nothing. Rewrite the first update so that it does both, without copying the items that did not change.
