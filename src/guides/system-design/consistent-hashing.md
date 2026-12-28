---
title: "Consistent hashing and fixed slots"
description: "Spread keys across servers so adding one moves little data: why remainders break down, rings with virtual nodes, fixed slots, replication and hot keys."
order: 16
checked: 2026-12-28
sources:
  - name: "Apache Cassandra: Dynamo style architecture"
    url: https://cassandra.apache.org/doc/latest/cassandra/architecture/dynamo.html
  - name: "Redis: cluster specification"
    url: https://redis.io/docs/latest/operate/oss_and_stack/reference/cluster-spec/
related:
  - backend/sharding-and-partitioning
  - backend/caching-and-stampedes
  - backend/key-value-data-modelling
---

## In brief

With `hash(key) % servers`, adding one server moves most keys. Consistent hashing and fixed slots move only about the share the new server takes.

## How it works

- **The ring.** Hash servers and keys onto a circle. A key belongs to the next server clockwise.
- **Adding a server** takes over part of its neighbours' ranges and nothing else moves.
- **Virtual nodes.** Give each server many points so load evens out. Cassandra calls them vnodes.
- **Fixed slots.** Redis Cluster splits keys into 16384 slots with `CRC16(key) mod 16384` and assigns slots to nodes, so rebalancing means moving slots.
- **Keeping keys together.** Redis hashes only the part in braces when a key has one.
- **Replicas** go to the next distinct servers, ideally in other racks or zones.

Save this as `ring.mjs`.

```js
// Spread 10,000 keys over servers, then add one. How many keys move?
import { createHash } from 'node:crypto';
const hash = (text) => createHash('sha256').update(text).digest().readUInt32BE(0);
const keys = Array.from({ length: 10_000 }, (_, i) => `user:${i}`);

const byRemainder = (nodes) => (key) => nodes[hash(key) % nodes.length];

// Each server takes many points on a circle. A key belongs to the next point clockwise.
function byRing(nodes, points) {
  const marks = nodes
    .flatMap((node) => Array.from({ length: points }, (_, i) => [hash(`${node}#${i}`), node]))
    .sort((a, b) => a[0] - b[0]);
  return (key) => {
    const h = hash(key);
    let low = 0;
    let high = marks.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (marks[mid][0] < h) low = mid + 1;
      else high = mid;
    }
    return marks[low % marks.length][1];
  };
}

const four = ['a', 'b', 'c', 'd'];
const five = [...four, 'e'];
const moved = (before, after) => keys.filter((k) => before(k) !== after(k)).length;
const busiest = (place, nodes) => {
  const load = new Map(nodes.map((n) => [n, 0]));
  for (const key of keys) load.set(place(key), load.get(place(key)) + 1);
  return (Math.max(...load.values()) / (keys.length / nodes.length)).toFixed(2);
};

console.log('remainder, 4 to 5 servers, keys moved:', moved(byRemainder(four), byRemainder(five)));
console.log('ring,      4 to 5 servers, keys moved:', moved(byRing(four, 100), byRing(five, 100)));
console.log('busiest server against an even share, 1 point each:   ', busiest(byRing(four, 1), four));
console.log('busiest server against an even share, 100 points each:', busiest(byRing(four, 100), four));
```

It prints:

```text
remainder, 4 to 5 servers, keys moved: 8076
ring,      4 to 5 servers, keys moved: 1783
busiest server against an even share, 1 point each:    1.90
busiest server against an even share, 100 points each: 1.09
```



## Where it breaks in production

- **Remainder hashing** in a cache: one new server and most lookups miss at once.
- **One point per server,** leaving one with far more than its share.
- **A hot key.** No placement scheme splits the traffic of a single key.
- **Clients with different server lists** sending the same key to different places.
- **Moving data while serving it** without saying who answers during the move.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Remainder | Trivial | Nearly everything moves |
| Ring with virtual nodes | Little movement, even load | A larger table to manage |
| Fixed slots | Explicit control, easy to reason about | Slot count chosen in advance |
| Lookup table per key | Any placement | The table becomes a service |

## Interview questions

### Why not hash modulo the number of servers? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Changing the number changes the result for most keys, so a cache empties and a database has to move most rows. Schemes that map keys to positions or slots move only the new share.

**Follow-ups**

- How much moves from 4 to 5?
- What about removing one?

**Red flags**

- Not knowing what moves
- Saying consistent hashing moves nothing

</details>

### What are virtual nodes for? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** With one point each, ranges are very uneven. Many points per server average this out, spread a failed server's load over many others and let bigger machines take more points.

**Follow-ups**

- What do they cost?
- How many would you use?

**Red flags**

- Confusing them with replicas
- No mention of failure

</details>

### One key takes a third of all reads. What now? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Placement will not help. Cache it closer to readers, keep copies under several keys and pick one per read, or split the value. Say how writes keep copies in step.

**Follow-ups**

- How do you find the key?
- What if it is write heavy?

**Red flags**

- Adding servers
- Ignoring freshness

</details>

## Practise

**Exercise.** In `ring.mjs`, change `const five = [...four, 'e'];` to `const five = ['e', ...four];`.

**Expected result.** The remainder count changes, to 7928, because it depends on list order. The ring still moves 1783, because a key's owner depends only on where the points fall.
