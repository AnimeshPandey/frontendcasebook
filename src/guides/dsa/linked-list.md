---
title: "Linked list: insert without moving the rest"
description: "Keep what comes next for each item, so a change in the middle touches two entries. Predict, trace, order the lines, then write it in your browser."
order: 17
checked: 2026-12-30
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
  - name: "Figma: realtime editing of ordered sequences"
    url: https://www.figma.com/blog/realtime-editing-of-ordered-sequences/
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

### Why it works

The map holds, for each track, the track that plays after it. Putting a new track after another changes two of those links, however long the list is.

The order of the two writes matters. The new track has to take over the old successor before that link is overwritten. The id 0 stands for both ends of the list, so adding at the front needs no special case.

### Mistakes that look right

| The change | Call | Should give | Gives |
|---|---|---|---|
| The two writes swapped | `playOrder([[1,0],[2,1],[3,2]])` | `[1,2,3]` | runs until stopped |
| The new track points at the end | `playOrder([[1,0],[2,1],[3,1]])` | `[1,3,2]` | `[1,3]` |
| The link to the new track is never written | `playOrder([[1,0],[2,1],[3,2]])` | `[1,2,3]` | `[]` |
| The walk starts one track late | `playOrder([[1,0],[2,1],[3,2]])` | `[1,2,3]` | `[2,3]` |

The first one makes a track point at itself, so the walk goes round it for ever.

### What it costs

An insert is three map operations whatever the length, and reading the order out is one walk. The map holds one entry per track.

The counts come from tracks added after one picked at random. Each number is the map lookups and writes on one side, and the items searched past or shifted on the other.

| Tracks | Links in a map | Splice into an array |
|---|---|---|
| 1,000 | 4,002 | 501,214 |
| 2,000 | 8,002 | 2,000,714 |
| 4,000 | 16,002 | 8,008,317 |

This compares steps, not time. An array's steps are very cheap, so for short lists it can be just as fast.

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

### If the question changes

| If you are asked for | Change | Call | Gives |
|---|---|---|---|
| Only the first three | Stop the walk at three | `playOrder([[1,0],[2,1],[3,2],[4,3]])` | `[1,2,3]` |
| Five plays with the list on repeat | At the end, start again from the front | `playOrder([[1,0],[2,1]])` | `[1,2,1,2,1]` |

The second needs a list that is not empty, or there is nothing to start again from.

### When to use something else

- You read by position, such as track number 500: an array.
- The list is short, or changes rarely and is read often: an array.
- Tracks are removed or moved: keep a second map of the track before each one, which makes it a doubly linked list.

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

### Tracks can now be removed and moved. What changes? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Removing a track means changing the link that points to it, and a one way list can only find that by walking. So I keep a second map from each track to the one before it. Removal joins the two neighbours, and a move is a removal then an insert. Both maps change together, so I put the writes in one function and test that walking backwards gives the forward list reversed. Moving a track after itself has to be refused.

**Follow-ups**

- What happens if the track to insert after has been removed?
- How would you undo a move?

**Red flags**

- Walks from the start to find the track before.
- Updates one map and forgets the other.

</details>

### Several people reorder one shared playlist at the same time. How do you store the order? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Links are fragile here: if two people send new links worked out from the same old list, applying both can lose a track or make a loop. I would give each item a sortable position key that falls between its neighbours, so a move writes one row. Two people inserting in the same gap can pick the same key, so the server gives one of them a new key, and keys that grow long are respaced now and then. I would decide what happens when one person removes an item that another is moving.

**Follow-ups**

- Why not number the items 1, 2, 3?
- Someone edits offline for a day. What happens when they reconnect?

**Red flags**

- Renumbers every item on each move.
- Assumes edits arrive one at a time.

</details>

## Practise

**Exercise.** Write `playOrder` and run the tests. The last one adds 300,000 tracks, some at the end and some in the middle, so searching an array for each runs out of time.

Then write `reverse(head)`: turn a linked list around by changing where each node points.

<div class="lesson-step" data-step="write"></div>

<div class="lesson-step" data-step="twist"></div>

**Expected result.** All six tests pass in the first box and all four in the second.

The same idea keeps undo history, a queue you can edit in the middle and the order of a least recently used cache.
