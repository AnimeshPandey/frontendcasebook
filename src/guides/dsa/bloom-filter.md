---
title: "Bloom filters: a cheap no"
description: "Ask whether a page was seen without keeping every address. Predict, trace, order the lines, then write the filter in your browser."
order: 24
checked: 2026-12-29
lesson: bloom-filter
sources:
  - name: "Redis: Bloom filter, with sizing formulas"
    url: https://redis.io/docs/latest/develop/data-types/probabilistic/bloom-filter/
  - name: "RocksDB wiki: Bloom filter"
    url: https://github.com/facebook/rocksdb/wiki/RocksDB-Bloom-Filter
related:
  - dsa/maps-and-sets
  - system-design/web-crawler
  - dsa/consistent-hashing
---

## In brief

A crawler kept every address it had fetched in a list, and checked each new link against it. The list was checked with includes, so the more it had fetched, the slower every link became.

```js
function mightHaveSeen(added, asked) {
  const list = [];
  for (const url of added) if (!list.includes(url)) list.push(url);
  return asked.map((url) => list.includes(url));
}
```

Each check walks the whole list, and the list holds every address in full.

A set would end the walk, but it still keeps every address. A Bloom filter keeps only a row of bits. Each address sets a few of them. If one of an address's bits is clear, the address was never added. If all are set, it probably was.

## How it works

The filter is m bits and k hash functions. To add an item, set the k places its hashes give. To check one, look at those places. One clear bit proves the item was never added. All bits set means it was added, or that other items happened to set the same places, which is called a false positive. There are no false negatives.

You choose the size from the error rate you can live with. The [Redis documentation](https://redis.io/docs/latest/develop/data-types/probabilistic/bloom-filter/) gives the formulas: about 10 bits an item and 7 hashes for a 1% false positive rate, however long the items are.

### Predict

This version says yes when any of the places is set. Four pages were added. It is asked about `/blog`, which was added, and `/help`, which was not but shares one of its three places with them. What does it return? Is it `[true,false]`, `[true,true]` or `[false,false]`?

```js
function mightHaveSeen(added, asked, size, hashes) {
  const bits = new Uint8Array(size);
  const positions = (text) => Array.from({ length: hashes }, (_, seed) => {
    let h = 2166136261 ^ seed;
    for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    return ((h ^ (h >>> 13)) >>> 0) % size;
  });
  for (const url of added) {
    for (const at of positions(url)) bits[at] = 1;
  }
  return asked.map((url) => positions(url).some((at) => bits[at] === 1));
}
```

<div class="lesson-step" data-step="predict"></div>

<details>
<summary>Answer</summary>

It returns `[true,true]`. `/help` has at least one place in common with the pages that were added, and one is enough for this code. A page was added only if all of its places are set, so the check must use every.

</details>

### Trace it

The pages `/`, `/about`, `/blog`, `/cart` and `/docs` are added to a filter of 16 bits, with two hashes. The places each one gets are given. For each, say how many of its places were already set and how many bits are set afterwards.

<div class="lesson-step" data-step="trace"></div>

<details>
<summary>The whole table</summary>

| Places | Already set | Set in all |
|---|---|---|
| 8 and 1 | 0 | 2 |
| 9 and 1 | 1 | 3 |
| 3 and 7 | 0 | 5 |
| 14 and 10 | 0 | 7 |
| 13 and 3 | 1 | 8 |

</details>

### Read a solution

```js
function mightHaveSeen(added, asked, size, hashes) {
  const bits = new Uint8Array(size);
  const positions = (text) => Array.from({ length: hashes }, (_, seed) => {
    let h = 2166136261 ^ seed;
    for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    return ((h ^ (h >>> 13)) >>> 0) % size;
  });
  for (const url of added) {
    for (const at of positions(url)) bits[at] = 1;
  }
  return asked.map((url) => positions(url).every((at) => bits[at] === 1));
}
```

Each add or check costs one hash for each seed, whatever has been added before, and the memory is the bits you chose at the start.

### Put it in order

<div class="lesson-step" data-step="order"></div>

The lines are those of the solution above, mixed with two that look right and are not.

<div class="lesson-static">

```text
let h = 2166136261;
let h = 2166136261 ^ seed;
for (const at of positions(url)) bits[at] = 1;
h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
}
}
return ((h ^ (h >>> 13)) >>> 0) % size;
return asked.map((url) => positions(url).every((at) => bits[at] === 1));
for (const url of added) {
for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
const positions = (text) => Array.from({ length: hashes }, (_, seed) => {
const bits = new Uint8Array(size);
return asked.map((url) => positions(url).some((at) => bits[at] === 1));
function mightHaveSeen(added, asked, size, hashes) {
});
```

</div>

## Where it breaks in production

- **It fills up.** Bits are only ever set. Add more items than you sized it for and the false positive rate climbs until nearly every answer is maybe.
- **You cannot remove.** Clearing a bit may remove another item too. The filter then says no to something that was added, the one answer it must never give. A counter in place of each bit allows removal, for several times the memory.
- **A maybe may still need checking.** If a wrong yes means real work is skipped, such as a page never fetched, either accept the loss or confirm a yes against the full store.
- **The hashes must differ.** If every seed gives the same place, the filter has one place for each item and is wrong far more often.
- **Writer and reader must agree.** A filter built by one program and read by another works only when both compute the same places from the same text.

## Trade-offs

| Way | Memory | Wrong answers | Remove | Use when |
|---|---|---|---|---|
| A list and `includes` | Every item | None | Yes | Never on a list that grows |
| A set | Every item | None | Yes | The items fit in memory |
| A Bloom filter | About 10 bits an item at 1% | Some false yes, no false no | No | A wrong yes is cheap or gets checked |
| A counting filter | A counter for each bit | The same | Yes | Items also leave |
| Ask the database each time | None of your own | None | Yes | Lookups are rare |

## Interview questions

### A crawler has fetched a billion pages. How does it know a link is new? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A billion full addresses do not fit comfortably in one process. I keep a Bloom filter in memory in front of the store of fetched pages. A no is certain, so the link is new and no lookup is needed. A yes is checked against the store if losing a page matters. At 1% the filter needs about 10 bits a page, so a billion pages take a little over a gigabyte.

**Follow-ups**

- The filter has become too full. What now?
- How would several crawler machines share it?

**Red flags**

- Says a yes proves the page was fetched.
- Expects to enlarge the filter from its own bits. The items are not in it.

</details>

### Why can a Bloom filter be wrong in one direction only? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Adding an item sets bits and nothing ever clears them. So every item that was added finds all its bits set, and a clear bit is proof of absence. Other items can set all the bits of an item never added, which gives the false yes.

**Follow-ups**

- What happens to the error rate as you add more?
- Why use more than one hash, and why not very many?

**Red flags**

- Says it can give false negatives after many additions.

</details>

### Where does a database use one, and what does it save? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A store that keeps data in many sorted files asks each file's filter first. A no means the file cannot hold the key, so it is not read. RocksDB does this, and the saving for each lookup is biggest when the key is not there at all.

**Follow-ups**

- Why does this help missing keys most?
- What do you trade if you give the filter more bits?

**Red flags**

- Thinks the filter returns the value.

</details>

## Practise

**Exercise.** Write `mightHaveSeen` and run the tests. The hashing is given. The last test adds 100,000 pages and asks about each, so walking a list runs out of time.

Then write `runFilter(events, size, hashes)`, the version that can remove pages.

<div class="lesson-step" data-step="write"></div>

<div class="lesson-step" data-step="twist"></div>

**Expected result.** All seven tests pass in the first box and all four in the second.

The same test lets a database skip a file that cannot hold a key, so most lookups for a missing key never read the disk.
