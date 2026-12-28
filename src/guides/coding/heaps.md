---
title: "Heaps and priority queues"
description: "Keep the smallest item at hand: a heap in an array, push and pop, merging sorted lists, scheduling and writing one in JavaScript."
order: 22
checked: 2026-12-28
sources:
  - name: "Python: heapq"
    url: https://docs.python.org/3/library/heapq.html
  - name: "NIST: heap"
    url: https://xlinux.nist.gov/dads/HTML/heap.html
related:
  - coding/top-k
  - coding/intervals
  - coding/graph-search
---

## In brief

A heap keeps the smallest, or largest, item at the front while items come and go. Reach for it when you keep asking for the next one and the set keeps changing.

## How it works

- **A tree in an array.** The children of position i are at 2i + 1 and 2i + 2.
- **One rule:** a parent is never after its children. Siblings are in no order.
- **Push** adds at the end and moves up. **Pop** takes the front, moves the last item there and lets it sink.
- **Cost:** peek is constant, push and pop are logarithmic.
- **Merging k lists** keeps one item per list in the heap.
- **Uses:** schedulers, shortest paths, top k and running medians.
- **Python** has `heapq`, a min heap, with max heap functions since 3.14, and `heapify` builds one in linear time. JavaScript has no built in heap, so be ready to write one.

Save this as `heap.mjs`.

```js
// A binary heap in an array, used to merge several sorted feeds.
function createHeap(before) {
  const items = [];
  const swap = (i, j) => ([items[i], items[j]] = [items[j], items[i]]);
  return {
    size: () => items.length,
    push(item) {
      items.push(item);
      for (let i = items.length - 1; i > 0; ) {
        const parent = (i - 1) >> 1;
        if (!before(items[i], items[parent])) break;
        swap(i, parent);
        i = parent;
      }
    },
    pop() {
      const top = items[0];
      const last = items.pop();
      if (items.length) {
        items[0] = last;
        for (let i = 0; ; ) {
          let best = i;
          for (const child of [2 * i + 1, 2 * i + 2]) {
            if (child < items.length && before(items[child], items[best])) best = child;
          }
          if (best === i) break;
          swap(i, best);
          i = best;
        }
      }
      return top;
    },
  };
}

function merge(lists) {
  const heap = createHeap((a, b) => a.value < b.value);
  lists.forEach((list, from) => list.length && heap.push({ value: list[0], from, at: 0 }));
  const out = [];
  while (heap.size()) {
    const { value, from, at } = heap.pop();
    out.push(value);
    if (at + 1 < lists[from].length) heap.push({ value: lists[from][at + 1], from, at: at + 1 });
  }
  return out;
}

console.log(merge([[1, 9, 12], [2, 3], [], [0, 100]]).join(' '));

let seed = 8;
const random = (n) => (seed = (seed * 48271) % 2147483647) % n;
for (let run = 0; run < 1000; run++) {
  const lists = Array.from({ length: random(5) }, () => Array.from({ length: random(6) }, () => random(20)).sort((a, b) => a - b));
  const expected = lists.flat().sort((a, b) => a - b);
  if (merge(lists).join() !== expected.join()) throw new Error('wrong order');
}
console.log('matched a full sort 1000 times');
```

It prints:

```text
0 1 2 3 9 12 100
matched a full sort 1000 times
```



## Where it breaks in production

- **Expecting a sorted array.** Only the front is known.
- **Sinking to the first child** and not the smaller one.
- **Changing an item's priority** in place, which breaks the order. Push a new entry and skip stale ones.
- **Ties** between objects that cannot be compared. Add a counter.
- **An unbounded queue** where low priority work waits forever.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Heap | Fast next item with changes | No search, no order beyond the front |
| Sort once | Simple | Poor when items keep arriving |
| Scan each time | No structure | Linear per request |
| Balanced tree | Ordered ranges | More code |

## Interview questions

### Merge k sorted lists. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Put the first item of each list in a min heap. Pop, output, and push the next item from the same list. Time is n log k with k entries held.

**Follow-ups**

- What if the lists are streams?
- Why not concatenate and sort?

**Red flags**

- Scanning all heads each time
- Holding everything in the heap

</details>

### Implement a priority queue. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** An array with push that sifts up and pop that sifts down toward the smaller child. Take a comparison function, and handle the empty and single item cases.

**Follow-ups**

- How do you change a priority?
- How do you keep equal items in order?

**Red flags**

- Sorting on every push
- Losing the last item on pop

</details>

### Keep the median of a stream. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Two heaps: a max heap for the lower half and a min heap for the upper, kept within one item of each other. The median is at the fronts.

**Follow-ups**

- What if values expire?
- What about memory?

**Red flags**

- Sorting the whole stream each time
- Unbalanced heaps

</details>

## Practise

**Exercise.** In `heap.mjs`, change the pop loop to look only at the child `2 * i + 1`.

**Expected result.** The first example still prints in order, and the random check stops the script with "wrong order". One passing example proves very little.
