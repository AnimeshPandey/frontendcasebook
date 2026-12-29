---
title: "Linked list: insert without moving the rest"
description: "Keep what comes next for each item, so a change in the middle touches two entries. Predict, trace, order the lines, then write it in your browser."
order: 17
checked: 2026-12-29
lesson: linked-list
sources:
  - name: "MDN: Array.prototype.splice"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/splice
  - name: "MDN: Array.prototype.indexOf"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/indexOf
  - name: "MDN: Map"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Map
  - name: "NIST Dictionary of Algorithms: linked list"
    url: https://xlinux.nist.gov/dads/HTML/linkedList.html
related:
  - dsa/lru-cache
  - dsa/maps-and-sets
  - dsa/stacks
---

## In brief

A playlist editor saved each change as "put this track after that one" and rebuilt the order by finding the track in an array and splicing. With a long imported history, opening the playlist froze the page.

```js
function playOrder(inserts) {
  const order = [];
  for (const [id, after] of inserts) {
    order.splice(order.indexOf(after) + 1, 0, id);
  }
  return order;
}
```

Every change searches the array for a track, then `splice` shifts everything behind the new one.

Do not keep positions. Keep, for each track, the track that comes after it. Putting a new one in the middle then changes two entries and moves nothing.

## How it works

That is a linked list. In JavaScript the links can be object properties, or entries in a `Map` from id to next id, which also finds any track in one step. An extra entry, number 0 here, stands before the first track. It is often called a sentinel, and it means the front is not a special case.

### Predict

This version keeps the first track in a variable. It adds 1 at the front, 2 after 1, then 3 at the front. What does it return: `[3,1,2]`, `[3]` or `[1,2,3]`?

```js
function playOrder(inserts) {
  const next = new Map();
  let head = 0;
  for (const [id, after] of inserts) {
    if (after === 0) {
      next.set(id, 0);
      head = id;
    } else {
      next.set(id, next.get(after));
      next.set(after, id);
    }
  }
  const order = [];
  for (let id = head; id !== 0; id = next.get(id)) order.push(id);
  return order;
}
```

<div class="lesson-step" data-step="predict"></div>

<details>
<summary>Answer</summary>

It returns `[3]`. The new first track points at nothing, so the old first track and everything after it is lost. A new track must point at whatever followed the place it goes into, the front included.

</details>

### Trace it

The changes are: 1 at the front, 2 after 1, 3 after 1, 4 at the front, and 5 after 3. After each, which track follows the new one (0 for none), and in which place is the new one, counting from 1?

<div class="lesson-step" data-step="trace"></div>

<details>
<summary>The whole table</summary>

| Change | Track after the new one | Place of the new one |
|---|---|---|
| 1 at the front | 0 | 1 |
| 2 after 1 | 0 | 2 |
| 3 after 1 | 2 | 2 |
| 4 at the front | 1 | 1 |
| 5 after 3 | 2 | 4 |

</details>

### Read a solution

```js
function playOrder(inserts) {
  // Entry 0 is before the first track.
  const next = new Map([[0, 0]]);
  for (const [id, after] of inserts) {
    // The new track takes over what followed.
    next.set(id, next.get(after));
    // Then the one before points at it.
    next.set(after, id);
  }
  const order = [];
  for (let id = next.get(0); id !== 0; id = next.get(id)) order.push(id);
  return order;
}
```

The two lines in the loop must run in this order. Swap them and the new track ends up pointing at itself.

### Put it in order

<div class="lesson-step" data-step="order"></div>

The lines are those of the solution above, mixed with two that look right and are not.

<div class="lesson-static">

```text
next.set(id, next.get(after));
next.set(after, next.get(id));
}
function playOrder(inserts) {
for (let id = next.get(0); id !== 0; id = next.get(id)) order.push(id);
for (const [id, after] of inserts) {
}
next.set(after, id);
for (let id = next.get(0); id !== 0; id = next.get(id)) order.unshift(id);
const order = [];
const next = new Map([[0, 0]]);
return order;
```

</div>

## Where it breaks in production

- **No jumping to a place.** "The 500th item" means walking 500 links. Keep an array as well if you need both, and rebuild it after changes.
- **A loop in the data.** A bad link makes the walk endless. Cap the steps, or remember what you have visited.
- **Removing from the middle.** With only a next link you must find the item before. Keep a previous link too, which is a doubly linked list.
- **Two people editing.** "After track 7" still makes sense when others insert. "At place 3" does not. Decide what happens when track 7 has been removed.

## Trade-offs

| Way | Insert in the middle | Find by place | Use when |
|---|---|---|---|
| Array with `splice` | Grows with the length | One step | Short lists, mostly read |
| Linked list with a `Map` | Two entries | Walk the chain | Long lists with many edits |
| `Set` or `Map` alone | Cannot, it keeps insertion order | Walk it | Only adding at the end and removing |

## Interview questions

### Reverse a linked list. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Walk the list holding the part already reversed. For each node, remember the rest, point the node at the reversed part, and move on. One pass, no extra memory. I use a loop, since recursion can overflow on a long list.

**Follow-ups**

- What is returned for an empty list?
- Reverse it in groups of k.

**Red flags**

- Overwrites `next` before saving it.
- Copies to an array without saying what that costs.

</details>

### Does this list contain a loop? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A set of visited nodes works and is clear. To use no extra memory, move one pointer one step and another two steps: if they meet there is a loop, and if the fast one reaches the end there is none.

**Follow-ups**

- How do you find where the loop starts?
- Why must they meet?

**Red flags**

- Relies on a maximum length without saying where it comes from.

</details>

### Design a queue where any item can be cancelled or moved. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A map from id to a node, and nodes linked both ways, so cancel, move to front and add are each a few pointer changes. I say what the sentinel nodes are, and what happens on an unknown id. If moving is never needed, a `Map` alone is simpler.

**Follow-ups**

- The queue must survive a reload.
- Two workers take from it.

**Red flags**

- Finds the item with `indexOf` on every cancel.

</details>

## Practise

**Exercise.** Write `playOrder` and run the tests. The last one adds 300,000 tracks, some at the end and some near the front, so searching an array for each runs out of time.

Then write `reverse(head)`: turn a linked list around by changing where each node points.

<div class="lesson-step" data-step="write"></div>

<div class="lesson-step" data-step="twist"></div>

**Expected result.** All six tests pass in the first box and all four in the second.

The same idea keeps undo history, a queue you can edit in the middle and the order of a least recently used cache.
