---
title: "Ring buffer: keep the last few, in fixed memory"
description: "Write into the same slots round and round, so old entries are overwritten and nothing moves. Trace it, then write it in your browser."
order: 28
checked: 2026-12-30
lesson: ring-buffer
sources:
  - name: "NIST Dictionary of Algorithms: circular queue"
    url: https://xlinux.nist.gov/dads/HTML/circularQueue.html
  - name: "MDN: Array.prototype.shift"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/shift
  - name: "MDN: Atomics"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Atomics
  - name: "Linux kernel: circular buffers"
    url: https://docs.kernel.org/core-api/circular-buffers.html
  - name: "Node.js: backpressuring in streams"
    url: https://nodejs.org/learn/modules/backpressuring-in-streams
  - name: "Python: deque with a maximum length"
    url: https://docs.python.org/3/library/collections.html
related:
  - dsa/deque
  - dsa/sliding-window
  - backend/queues-and-delivery
---

## In brief

A service kept its last hundred thousand log lines in memory to attach to crash reports. For each new line the code built a new array of the old lines and the new one, then cut it back to size. Under load the process spent its time copying a hundred thousand entries, once for every line written. The story is made up.

```js
function lastLines(lines, size) {
  let kept = [];
  for (const line of lines) {
    kept = kept.concat(line).slice(-size);
  }
  return kept;
}
```

No entry ever needs to move. Only the idea of where the list starts does.

## How it works

A ring buffer is an array of fixed size used in a circle. Each write goes to the next slot, and after the last slot comes the first, so the newest entry lands on the oldest. Nothing is moved. Reading starts at the oldest entry still held and goes round. One number, how many entries were ever written, is enough to work out both places.

### Predict

This version returns the slots as they are. It keeps the last 3 of the lines 1, 2, 3, 4 and 5. Does it return `[3,4,5]`, `[4,5,3]` or `[1,4,5]`?

```js
function lastLines(lines, size) {
  const slots = [];
  for (let i = 0; i < lines.length; i += 1) slots[i % size] = lines[i];
  return slots;
}
```

<div class="lesson-step" data-step="predict"></div>

<details>
<summary>Answer</summary>

It returns [4,5,3]. Lines 4 and 5 overwrite slots 0 and 1, so the oldest kept line is in slot 2. Reading must start there.

</details>

### Trace it

There are three slots, numbered 0 to 2, and the lines 1 to 7 arrive in turn. For each line, which slot does it go into, and which is the oldest line still held?

<div class="lesson-step" data-step="trace"></div>

<details>
<summary>The whole table</summary>

| Line | Slot written | Oldest line kept |
|---|---|---|
| 1 | 0 | 1 |
| 2 | 1 | 1 |
| 3 | 2 | 1 |
| 4 | 0 | 2 |
| 5 | 1 | 3 |
| 6 | 2 | 4 |
| 7 | 0 | 5 |

</details>

### Read a solution

```js
function lastLines(lines, size) {
  const slots = new Array(size);
  // How many lines have ever been written.
  let written = 0;
  for (const line of lines) {
    slots[written % size] = line;
    written += 1;
  }
  const held = Math.min(written, size);
  // The number of the oldest line still held.
  const start = written - held;
  return Array.from({ length: held }, (_, i) => slots[(start + i) % size]);
}
```

### Put it in order

<div class="lesson-step" data-step="order"></div>

The lines are those of the solution above, mixed with two that look right and are not.

<div class="lesson-static">

```text
}
}
const held = size;
let written = 0;
const held = Math.min(written, size);
written += 1;
const start = written - held;
const start = written % size;
return Array.from({ length: held }, (_, i) => slots[(start + i) % size]);
slots[written % size] = line;
const slots = new Array(size);
function lastLines(lines, size) {
for (const line of lines) {
```

</div>

### Why it works

Writes visit the slots in turn, so the last `size` writes sit in different slots and nothing older survives. Counting from 0, write number n sits in slot `n % size`. The oldest entry held is number `written - held`, and the ones after it follow in order.

### Mistakes that look right

| The change | Call | Should give | Gives |
|---|---|---|---|
| Starts reading at the next slot to be written | `lastLines(["a","b","c"], 4)` | `["a","b","c"]` | `[undefined,"a","b"]` |
| Assumes the buffer is full | `lastLines(["a","b"], 4)` | `["a","b"]` | `[undefined,undefined,"a","b"]` |
| Never counts a write | `lastLines(["a","b","c"], 2)` | `["b","c"]` | `[]` |
| Reads the slots from 0 | `lastLines(["a","b","c","d"], 3)` | `["b","c","d"]` | `["d","b","c"]` |

The first two only fail before the buffer has filled, which a test with many lines never sees.

### What it costs

Each line is one write, whatever the size. Calling `push` and then `shift` is the plainer fix for the code above. The language defines `shift` as moving every later entry down one place, and engines differ in how well they avoid that work, so measure your own case.

The counts keep the last 1,000 lines. Each number is how many entries were copied.

| Lines | Ring buffer | A new array for each line |
|---|---|---|
| 2,000 | 1,000 | 3,002,000 |
| 4,000 | 1,000 | 7,004,000 |
| 8,000 | 1,000 | 15,008,000 |

## Where it breaks in production

- **Silent loss.** Overwriting is right for recent history and wrong for work that must be done. Count what was overwritten and report it.
- **Several writers.** Two threads can write the same slot. Use one writer, or have writers take turns behind a lock. Versions without a lock are much harder to get right, since a writer that stalls can be overtaken by a whole lap.
- **Old references.** A queue that only moves its head still holds the objects in the slots it has passed. Clear a slot when you take from it.
- **A crash loses it.** It is memory. For crash reports, write it out when an error is caught, and expect nothing if the process is killed.

## Trade-offs

| When full | What happens | Use for |
|---|---|---|
| Overwrite the oldest | The newest are kept | Recent logs and measurements |
| Refuse the new one | The producer learns at once | A request queue with a limit |
| Make the producer wait | Nothing is lost | Pipelines and streams |
| Grow | No loss until memory runs out | Rarely right on a server |

### If the question changes

| If you are asked for | Change | Call | Gives |
|---|---|---|---|
| Newest first | Read back from the last write | `lastLines(["a","b","c","d"], 3)` | `["d","c","b"]` |
| How many lines were overwritten | Return the number of the oldest one held | `lastLines(["a","b","c","d","e"], 3)` | `2` |

### When to use something else

- Entries must not be lost: a queue that makes the producer wait, or durable storage.
- You keep everything from the last hour, however much that is: a log by time with expiry.
- The list is small and the code should be plain: `push` and `shift` are fine.
- You write Python: `collections.deque` with `maxlen` does this.

## Interview questions

### Build a queue of fixed size where adding and taking both take constant time. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** An array, the place of the oldest entry and a count of entries held. Adding writes at head plus count, taken round, unless the queue is full. Taking reads at head, moves head on and lowers the count. The count is what tells full from empty, since head and the write place are equal in both. Without a count, leave one slot unused.

**Follow-ups**

- How would you make it grow?
- What should add do when full?

**Red flags**

- Calls `shift` constant time because it was fast in the one engine they tried.
- Cannot tell a full queue from an empty one.

</details>

### A producer is faster than its consumer. What can you do? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A buffer only delays the choice. I decide what may be lost: drop the oldest, drop the newest, or lose nothing and make the producer wait. Waiting needs a path back to the producer, as streams have when a write reports that the buffer is full. If it cannot wait, I spill to disk or add consumers. Whatever I choose, I measure the depth of the buffer and what was dropped.

**Follow-ups**

- The producer is a browser. What now?
- What size should the buffer be?

**Red flags**

- Makes the buffer bigger and calls it solved.
- Has no limit at all.

</details>

### Allow each client no more than 100 requests in any 60 seconds. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** For each client I keep a ring of the times of the last 100 accepted requests. A new one is allowed if there are fewer than 100 or the oldest is at least 60 seconds old, and then it takes that slot. It is exact and costs 100 numbers a client. If that is too much I use a token bucket, which allows bursts and is not the same rule.

**Follow-ups**

- Several servers share the limit.
- What do you tell a refused client?

**Red flags**

- Counts per calendar minute and allows 200 around the boundary.
- Keeps every request time forever.

</details>

### Design a flight recorder: every service keeps the last few minutes of detail and saves it only when something goes wrong. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Each process writes compact events into a ring limited by bytes, not by count, so one large event cannot blow the memory. A trigger, such as an error rate or a crash handler, copies the ring and writes it away without blocking requests. Secrets and personal data are kept out before events enter the ring, because a dump is easy to share. One trigger should ask the services in the same trace to save too, and dumps are rate limited so that a bad day does not fill the storage.

**Follow-ups**

- The process is killed by the system. What survives?
- How do you choose the window?

**Red flags**

- Writes all detail to disk all the time.
- Saves dumps that contain tokens.

</details>

## Practise

**Exercise.** Write `lastLines(lines, size)`. The last test sends 500,000 lines and keeps 100,000.

Then write `run(size, actions)`: a queue of fixed capacity that refuses when full.

<div class="lesson-step" data-step="write"></div>

<div class="lesson-step" data-step="twist"></div>

**Expected result.** Every test passes in both boxes.

The same slots make a bounded queue between a fast producer and a slow consumer, a recent history for crash reports, and a sliding log for rate limits.

### Further problems

Five more on the same pattern, from a first interview to a staff one. Open one and write it in your browser.

<div class="lesson-step" data-step="ladder"></div>

<div class="lesson-static">

#### Read round the end (junior)

slots is the array behind a ring buffer. Return count entries starting at position start, going back to position 0 after the last. count is never more than the number of slots.

<details>
<summary>One solution</summary>

```js
function readFrom(slots, start, count) {
  return Array.from({ length: count }, (_, i) => slots[(start + i) % slots.length]);
}
```

</details>

#### The sum of the last few (mid)

For each value in a stream of whole numbers, return the sum of the last size values, that one included. Early on there are fewer than size. size is at least 1 and can be 100,000, and the stream 200,000 long.

<details>
<summary>One solution</summary>

```js
function windowSums(values, size) {
  const slots = new Array(size);
  let sum = 0;
  return values.map((value, i) => {
    const at = i % size;
    // The slot about to be written holds the value that is leaving.
    if (i >= size) sum -= slots[at];
    slots[at] = value;
    sum += value;
    return sum;
  });
}
```

</details>

#### A limit over the last minute (mid)

times is a list of request times in milliseconds, in order. A request is allowed when fewer than limit requests were allowed in the windowMs before it: one allowed at exactly windowMs ago no longer counts. Refused requests never count. Return true or false for each. limit is at least 1 and can be 50,000.

<details>
<summary>One solution</summary>

```js
function allow(times, limit, windowMs) {
  // A ring of the last `limit` allowed times. The oldest is the one about to be overwritten.
  const slots = new Array(limit);
  let written = 0;
  return times.map((time) => {
    const oldest = slots[written % limit];
    if (written >= limit && time - oldest < windowMs) return false;
    slots[written % limit] = time;
    written += 1;
    return true;
  });
}
```

</details>

#### A reader that falls behind (senior)

A writer puts entries into a ring of size slots and a single reader takes them in order, more slowly. actions is a list of ["write", value] and ["read"]. A read returns { missed, value }: how many unread entries were overwritten since the last read, and the oldest entry still there that has not been read. It returns null when there is nothing new. Return the result of every read.

<details>
<summary>One solution</summary>

```js
function readAll(size, actions) {
  const slots = new Array(size);
  let written = 0; // How many entries have ever been written.
  let next = 0; // The number of the next entry the reader wants.
  const out = [];
  for (const [kind, value] of actions) {
    if (kind === 'write') {
      slots[written % size] = value;
      written += 1;
    } else if (next === written) out.push(null);
    else {
      const oldest = Math.max(next, written - size);
      out.push({ missed: oldest - next, value: slots[oldest % size] });
      next = oldest + 1;
    }
  }
  return out;
}
```

</details>

#### Let a client reconnect (staff)

A server numbers events from 1 and keeps the last size of them, so a client that reconnects can resume. actions is a list of ["publish", data] and ["connect", lastId], where lastId is the number of the last event the client saw, or 0 for a new client. For each connect, return the data of every event after lastId, or "reload" when some of them are no longer kept or lastId is higher than any number given. There can be 200,000 publishes with size 50,000.

<details>
<summary>One solution</summary>

```js
function serve(size, actions) {
  const slots = new Array(size);
  let last = 0; // The number of the newest event.
  const out = [];
  for (const [kind, value] of actions) {
    if (kind === 'publish') {
      last += 1;
      slots[last % size] = value;
    } else if (value > last || value < last - size) {
      // Either events after it have been dropped, or the number is from another run.
      out.push('reload');
    } else {
      out.push(Array.from({ length: last - value }, (_, i) => slots[(value + 1 + i) % size]));
    }
  }
  return out;
}
```

</details>

</div>
