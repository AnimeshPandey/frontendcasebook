---
title: "Design a key value store"
description: "Copies, read and write quorums, conflicting writes and repair: what a replicated store promises and what it does not."
order: 23
checked: 2026-12-29
sources:
  - name: "Apache Cassandra: Dynamo architecture"
    url: https://cassandra.apache.org/doc/latest/cassandra/architecture/dynamo.html
  - name: "Apache Cassandra: tombstones"
    url: https://cassandra.apache.org/doc/latest/cassandra/managing/operating/compaction/tombstones.html
  - name: "Apache Cassandra: repair"
    url: https://cassandra.apache.org/doc/latest/cassandra/managing/operating/repair.html
related:
  - system-design/consistent-hashing
  - backend/replication-and-consistency
  - backend/key-value-data-modelling
---

## In brief

A distributed key value store spreads keys over many machines and keeps several copies of each. You choose how many copies must answer a write and a read, and that choice trades speed and availability against staleness.

Interviewers use it to hear you reason about failure. They want the quorum rule, what it does not guarantee and how copies that disagree are brought back together.

## How it works

- **Placement.** A hash of the key picks its place on a ring, and the next few machines hold the copies. This is consistent hashing.
- **Quorums.** With N copies, a write waits for W of them and a read asks R. If W plus R is greater than N, every read set shares at least one copy with every write set.
- **Conflicts.** Two clients can write one key at once, or a copy can miss a write. Something has to decide which value stands. Cassandra uses the latest timestamp.
- **Repair.** Copies are compared and fixed, during reads and by a background process that compares hash trees so that only differences travel.

The sample counts every way a write and a read can choose among three copies.

Save this as `quorum.mjs`.

```js
// Three copies of a key. A write waits for `w` copies and a read asks `r` of them.
const copies = [0, 1, 2];
const choose = (k) => (k === 1 ? copies.map((c) => [c]) : k === 2 ? [[0, 1], [0, 2], [1, 2]] : [copies]);

// Every possible pair of "who got the write" and "who answered the read".
function staleReads(w, r) {
  let stale = 0;
  let total = 0;
  for (const written of choose(w)) {
    for (const read of choose(r)) {
      total++;
      if (!read.some((c) => written.includes(c))) stale++;
    }
  }
  return `${stale} of ${total}`;
}

for (const [w, r] of [[1, 1], [2, 1], [2, 2], [3, 1], [1, 3]]) {
  console.log(`w=${w} r=${r} w+r>3: ${w + r > 3 ? 'yes' : 'no '}  stale reads: ${staleReads(w, r)}`);
}

// Two writers, one clock is 2 seconds fast. The later write loses under "latest timestamp wins".
const first = { value: 'address A', stamp: 100 + 2 };
const second = { value: 'address B', stamp: 101 };
console.log('kept:', (second.stamp > first.stamp ? second : first).value, '(address B was written last)');
```

It prints:

```text
w=1 r=1 w+r>3: no   stale reads: 6 of 9
w=2 r=1 w+r>3: no   stale reads: 3 of 9
w=2 r=2 w+r>3: yes  stale reads: 0 of 9
w=3 r=1 w+r>3: yes  stale reads: 0 of 3
w=1 r=3 w+r>3: yes  stale reads: 0 of 3
kept: address A (address B was written last)
```

Once W plus R passes 3, no pairing misses the write. The last line shows what the rule does not cover: the later write is thrown away because an earlier writer had a fast clock.

## Where it breaks in production

- **Reading the rule as a promise of consistency.** Overlap means a read reaches a copy with the acknowledged write. It does not order writes that race, and a write that failed part way may still be seen later.
- **Clocks.** With latest timestamp wins, a machine whose clock is ahead beats a later write, and the loser vanishes without an error.
- **Deletes.** A removed key needs a marker that lasts longer than any copy can be away, or a returning copy brings the value back.
- **Hot keys.** One popular key lands on the same few machines however large the cluster is.
- **Repair left off.** Copies drift apart, reads at low levels return old values, and deleted data can come back.

## Trade-offs

| Setting, with 3 copies | Gain | Cost |
|---|---|---|
| W=1, R=1 | Fast, survives two copies down | Reads can be stale |
| W=2, R=2 | Reads meet the latest write, survives one down | Every operation waits for two |
| W=3, R=1 | Fast reads | A single copy down stops writes |
| W=1, R=3 | Fast writes | A single copy down stops reads |

If a value must never be decided by clocks, such as a balance or a unique name, use a store with a leader and transactions, or conditional writes, instead.

## Interview questions

### What does W + R > N give you? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Every read set and write set share a copy, so a read reaches at least one that has the last acknowledged write. It still needs a way to know which of the answers is newest.

**Follow-ups**

- What do you lose with W equal to N?
- What happens with one copy down at W=2?

**Red flags**

- Says it makes the store strongly consistent in every case.
- Cannot give an example where it fails to hold.

</details>

### A user changed their address and the old one came back. What could have happened? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Either the read asked only copies that missed the write, or two writes were ordered by clocks that disagreed, or a removed value returned from a copy that was away. I check the levels used, clock synchronisation and repair.

**Follow-ups**

- How would you find which of the three it was?
- Which writes would you make conditional?

**Red flags**

- Blames the cache without checking.
- Has not heard that clocks differ.

</details>

### Design a session store used from two regions. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Sessions are read on every request and written rarely, and a stale read can keep a signed out user in. I keep quorums inside the home region, replicate to the other without waiting, route a user to one region, and treat sign out as the case that must not be stale, with short lifetimes or a revocation check.

**Follow-ups**

- What happens when the home region fails?
- Why not require a quorum across both regions?

**Red flags**

- Ignores the delay between regions.
- Treats sign out like any other write.

</details>

## Practise

**Exercise.** In the quorum sample, set the first stamp to 100, as if that clock were right. Which address is kept?

**Expected result.** Address B, the one written last. Nothing else changed, so the earlier loss came only from a clock 2 seconds ahead.
