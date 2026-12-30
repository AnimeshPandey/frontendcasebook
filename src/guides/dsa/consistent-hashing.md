---
title: "Consistent hashing: write the ring"
description: "Add a cache server and move only its share of keys. Predict, trace, order the lines, then write the ring in your browser."
order: 25
checked: 2026-12-30
lesson: consistent-hashing
sources:
  - name: "Amazon: Dynamo, the paper, on rings and virtual nodes"
    url: https://www.allthingsdistributed.com/2007/10/amazons_dynamo.html
  - name: "Apache Cassandra: Dynamo style architecture"
    url: https://cassandra.apache.org/doc/latest/cassandra/architecture/dynamo.html
  - name: "Redis: cluster specification, fixed hash slots"
    url: https://redis.io/docs/latest/operate/oss_and_stack/reference/cluster-spec/
  - name: "RFC 8584: highest random weight"
    url: https://www.rfc-editor.org/rfc/rfc8584.html
related:
  - system-design/consistent-hashing
  - dsa/binary-search
  - dsa/bloom-filter
---

## In brief

A cache client picked the server for a key by walking a ring of server places. It worked the places out again for every key, so with 100 servers at 100 places each, one lookup did 10,000 hashes. The story is made up.

```js
function ownersOf(servers, keys, copies) {
  const hash = (text) => {
    let h = 2166136261;
    for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return (h ^ (h >>> 16)) >>> 0;
  };
  return keys.map((key) => {
    const at = hash(key);
    let first = null;
    let next = null;
    for (const server of servers) {
      for (let i = 0; i < copies; i++) {
        const point = hash(`${server}#${i}`);
        if (!first || point < first[0]) first = [point, server];
        if (point >= at && (!next || point < next[0])) next = [point, server];
      }
    }
    return (next ?? first)[1];
  });
}
```

The ring is rebuilt and walked from one end to the other for every single key.

The ring is worth having because the simple way, the hash of the key modulo the number of servers, moves most keys when a server joins: going from three servers to four moves three keys in four. A ring moves only the keys the new server takes. It just has to be built once and searched well.

## How it works

Hash every server to a number and picture the numbers on a circle. A key is hashed to the same circle and belongs to the first server at or after it, going round. A new server takes only the keys between each of its places and the place before.

One place for each server divides the circle very unevenly, so each server stands at many places, called virtual nodes in the [Dynamo paper](https://www.allthingsdistributed.com/2007/10/amazons_dynamo.html). Sort the places once, then find a key's place by halving.

### Predict

Three servers stand at one place each, in the order cedar, ash, birch round the ring. `cart:1` falls before the first place and `cart:2` past the last. This version does not go round: past the last place it takes the last server. What does it return for `cart:1` and `cart:2`? Is it `["cedar","cedar"]`, `["cedar","birch"]` or `["ash","birch"]`?

```js
function ownersOf(servers, keys, copies) {
  const hash = (text) => {
    let h = 2166136261;
    for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return (h ^ (h >>> 16)) >>> 0;
  };
  const ring = [];
  for (const server of servers) {
    for (let i = 0; i < copies; i++) ring.push([hash(`${server}#${i}`), server]);
  }
  ring.sort((a, b) => a[0] - b[0]);
  return keys.map((key) => {
    const found = ring.find(([place]) => place >= hash(key));
    return (found ?? ring[ring.length - 1])[1];
  });
}
```

<div class="lesson-step" data-step="predict"></div>

<details>
<summary>Answer</summary>

It returns `["cedar","birch"]`. `cart:1` meets cedar first. `cart:2` is past birch, the last place, and on a ring the next place after that is the first one, cedar. This version stops at birch, so the server that should own those keys never sees them.

</details>

### Trace it

Three points stand at 10, 45 and 80, numbered 0, 1 and 2. Keys arrive at 5, 50, 90, 45 and 81. For each, give the number of the point that owns it and where that point stands.

<div class="lesson-step" data-step="trace"></div>

<details>
<summary>The whole table</summary>

| Key at | Index of its point | Place of that point |
|---|---|---|
| 5 | 0 | 10 |
| 50 | 2 | 80 |
| 90 | 0 | 10 |
| 45 | 1 | 45 |
| 81 | 0 | 10 |

</details>

### Read a solution

```js
function ownersOf(servers, keys, copies) {
  const hash = (text) => {
    let h = 2166136261;
    for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return (h ^ (h >>> 16)) >>> 0;
  };
  const ring = [];
  for (const server of servers) {
    for (let i = 0; i < copies; i++) ring.push([hash(`${server}#${i}`), server]);
  }
  ring.sort((a, b) => a[0] - b[0]);
  return keys.map((key) => {
    const at = hash(key);
    let low = 0;
    let high = ring.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (ring[mid][0] < at) low = mid + 1;
      else high = mid;
    }
    return ring[low % ring.length][1];
  });
}
```

Building the ring hashes each place once and sorts them. After that each key costs one hash and about log of the number of places.

### Put it in order

<div class="lesson-step" data-step="order"></div>

The lines are those of the solution above, mixed with two that look right and are not.

<div class="lesson-static">

```text
let high = ring.length;
return keys.map((key) => {
const ring = [];
for (let i = 1; i < copies; i++) ring.push([hash(`${server}#${i}`), server]);
for (const server of servers) {
let low = 0;
h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
};
}
return (h ^ (h >>> 16)) >>> 0;
return ring[Math.min(low, ring.length - 1)][1];
}
for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
let h = 2166136261;
else high = mid;
ring.sort((a, b) => a[0] - b[0]);
h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
function ownersOf(servers, keys, copies) {
while (low < high) {
});
return ring[low % ring.length][1];
const mid = (low + high) >> 1;
}
const hash = (text) => {
const at = hash(key);
for (let i = 0; i < copies; i++) ring.push([hash(`${server}#${i}`), server]);
if (ring[mid][0] < at) low = mid + 1;
```

</div>

### Why it works

Servers and keys are hashed onto one circle of numbers. A key belongs to the first server place at or after it, going round past the largest number to the smallest.

A new server takes only the keys just before its own places. No key moves between two servers that were already there. Sorting the places once lets each key be found by binary search.

### Mistakes that look right

These use the servers `ash`, `birch` and `cedar` and four keys.

| The change | Call | Should give | Gives |
|---|---|---|---|
| The places are not sorted | `ownersOf(["ash","birch","cedar"], ["cart:1","cart:2","user:3","page:1"], 2)` | `["cedar","cedar","ash","birch"]` | `["cedar","cedar","ash","ash"]` |
| Keys past the last place stay on it | `ownersOf(["ash","birch","cedar"], ["cart:1","cart:2","user:3","page:1"], 1)` | `["cedar","cedar","cedar","cedar"]` | `["cedar","birch","birch","birch"]` |
| The search drops the middle place | `ownersOf(["ash","birch","cedar"], ["cart:1","cart:2","user:3","page:1"], 2)` | `["cedar","cedar","ash","birch"]` | `["birch","cedar","cedar","birch"]` |
| Every copy is hashed from the name alone | `ownersOf(["ash","birch","cedar"], ["cart:1","cart:2","user:3","page:1"], 3)` | `["cedar","cedar","ash","birch"]` | `["ash","cedar","cedar","birch"]` |

None of these throws. Each sends some keys to the wrong server, so test against a slow version that is plainly right.

### What it costs

The ring is built and sorted once, then each key costs one hash and a binary search.

The counts use 10 servers at 50 places each. Each number is how many multiplications the hash did.

| Keys | Sorted ring | Hash every place for every key |
|---|---|---|
| 100 | 7,190 | 640,790 |
| 200 | 8,090 | 1,281,690 |
| 400 | 9,890 | 2,563,490 |

Most of the first column is building the ring.

## Where it breaks in production

- **Too few places.** With one place each, the three servers in this lesson hold 95%, 5% and 0.1% of the circle. With fifty places each they hold 41%, 28% and 32%.
- **A popular key stays popular.** The ring spreads keys, not requests. One very busy key still lands on one server.
- **Clients disagree.** Two clients with different server lists send one key to two servers. The list has to reach every client.
- **Copies on one machine.** The next places round the circle may belong to the same server. Dynamo skips places until the copies are on different machines.
- **Moving is still work.** A new cache server starts empty and misses at first. A database has to copy rows before the new server can answer.

## Trade-offs

| Way | Keys that move when one server joins three | Balance | Use when |
|---|---|---|---|
| Hash modulo the count | About three in four | Even | The count never changes |
| A ring, one place each | Only the new server's | Poor | Never in production |
| A ring with virtual nodes | Only the new server's | Good, better with more places | Caches and Dynamo style stores |
| Fixed slots, moved by hand or by a controller | The slots you move | As you assign them | Redis Cluster, which has 16384 slots |

### If the question changes

| If you are asked for | Change | Call | Gives |
|---|---|---|---|
| Two copies of each key on different servers | Walk on from the key until two different names | `ownersOf(["ash","birch","cedar"], ["cart:1","user:3"], 3)` | `[["cedar","ash"],["ash","cedar"]]` |
| One server three times the size | Give it three times the places | `ownersOf(["ash","birch","cedar"], ["cart:1","cart:2","user:3","page:1"], 1)` | `["cedar","ash","ash","ash"]` |

To keep the code short, the first change reads the whole ring for each key. A real one stops as soon as it has two names. Places share out keys only roughly in proportion, and more places bring it closer.

### When to use something else

- The number of servers never changes: hash and take the remainder.
- You want to choose what moves and when: fixed slots, each assigned to a server.
- A handful of servers: give each key to the server with the highest hash of the key and the name together. It moves only the keys it must, as a ring does, and keeps no sorted places.

## Interview questions

### You add a cache server and the database is suddenly overloaded. Why? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The client picked servers by hash modulo the count, so changing the count sent most keys to a server that did not have them. Every one of those missed and went to the database. A ring with virtual nodes would have moved only the new server's share.

**Follow-ups**

- How would you add the server without the burst of misses?
- What happens when a server leaves?

**Red flags**

- Suggests a longer expiry time as the fix.

</details>

### How do you keep the servers evenly loaded on a ring? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Give each server many places, so its share is the sum of many small arcs. A larger machine gets more places. Then watch real load, because even shares of the circle are not even shares of traffic.

**Follow-ups**

- One key receives a tenth of all requests. What do you change?
- What does more places cost?

**Red flags**

- Believes the hash function alone balances three servers.

</details>

### Store every key on three servers. Which three? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The owner, then the next servers round the circle, skipping places that belong to a server already chosen. In a real system I would also skip a server in a rack or zone already used.

**Follow-ups**

- A replica is down during a write. What happens?
- Which copies move when a server joins?

**Red flags**

- Takes the next three places without checking whose they are.

</details>

### One cache server dies. What happens to its keys, and what else should you expect? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Its keys go to the next places on the ring. With many places for each server they are shared among the others and do not all land on one. Those keys are cold, so the database takes the misses, and the remaining servers take more requests. I need headroom for that, and one refill per key at a time. If a survivor tips over, the same thing happens again with fewer servers, so I would rather shed some load than let that start.

**Follow-ups**

- The dead server comes back empty. What happens now?
- How does a client learn that it is gone?

**Red flags**

- Says every key moves.
- Forgets that the misses reach the database.

</details>

### One key gets a tenth of all reads. Does consistent hashing help? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** No. It spreads keys, not traffic, and one key still lives on one server. I would find such keys from request counts, then keep a short lived copy inside each app process, or store the key under several names, chosen so that they land on different servers, and read one at random. That means writes update every copy, so I would say how stale a read may be. If the key is a counter with many writes, I split it into parts and add them when reading. That spreads the writes, not the reads.

**Follow-ups**

- How do you notice a key has become hot without logging every read?
- What breaks if the copies disagree?

**Red flags**

- Adds more servers.
- Says more places on the ring will fix it.

</details>

## Practise

**Exercise.** Write `ownersOf` and run the tests. The hashing is given. The last test has 50,000 keys and 10,000 places, so walking the ring for each key runs out of time.

Then write `replicasOf(servers, key, copies, count)`, which names the servers that store a key. `copies` is still the number of places for each server.

<div class="lesson-step" data-step="write"></div>

<div class="lesson-step" data-step="twist"></div>

**Expected result.** All seven tests pass in the first box and all four in the second.

The same ring lets a cache grow by one server and move only the keys that server takes, and lets a database put copies of a row on the next servers round.

### Further problems

Five more on the same pattern, from a first interview to a staff one. Open one and write it in your browser.

<div class="lesson-step" data-step="ladder"></div>

<div class="lesson-static">

#### Count the keys that move (junior)

Each key is a whole number, zero or more, and lives on server number key % servers. Return how many of the keys would be on a different server number if the count of servers changed from before to after.

<details>
<summary>One solution</summary>

```js
function moved(keys, before, after) {
  return keys.filter((key) => key % before !== key % after).length;
}
```

</details>

#### How much of the circle each owns (mid)

A ring has positions 0 to size - 1. points is a list of at least one [position, server], all positions different. A key at position p belongs to the first point at p or after it, going round to the lowest point after the end. Return an object giving, for each server, how many positions it owns.

<details>
<summary>One solution</summary>

```js
function shares(points, size) {
  const sorted = [...points].sort((a, b) => a[0] - b[0]);
  const out = {};
  sorted.forEach(([position, server], i) => {
    const [previous] = sorted[(i + sorted.length - 1) % sorted.length];
    // A point owns everything after the one before it. A lone point is its own "before" and owns it all.
    out[server] = (out[server] ?? 0) + ((position - previous + size) % size || size);
  });
  return out;
}
```

</details>

#### Give each key to its highest scorer (mid)

This is rendezvous hashing with the scores already worked out: scores[i][k] is the score of server servers[i] for key number k. Each key goes to the server with the highest score among those not listed in down. On equal scores the name that sorts first wins. Return the owner of each key, or null when every server is down. Each server has one score for every key.

<details>
<summary>One solution</summary>

```js
function owners(servers, scores, down) {
  const keys = scores[0]?.length ?? 0;
  const up = servers.map((name, i) => [name, scores[i]]).filter(([name]) => !down.includes(name));
  // Names in order first, so that only a strictly higher score replaces the one held.
  up.sort(([a], [b]) => (a < b ? -1 : 1));
  return Array.from({ length: keys }, (_, k) => {
    let best = null;
    let high = -Infinity;
    for (const [name, row] of up) {
      if (row[k] > high) {
        best = name;
        high = row[k];
      }
    }
    return best;
  });
}
```

</details>

#### Which stretches move to a new server (senior)

A ring has positions 0 to size - 1. points is the ring now, at least one [position, server], and joining lists different, unused positions for one new server. For each of them, the stretch that moves runs from just after the nearest point before it, old or new, up to and including it. Return [first, last, old owner] for each stretch, sorted by first. A stretch that wraps past size - 1 is written as two entries, one ending at size - 1 and one starting at 0. A key belongs to the first point at or after its position, going round.

<details>
<summary>One solution</summary>

```js
function moving(points, joining, size) {
  const old = [...points].sort((a, b) => a[0] - b[0]);
  const all = [...old.map(([position]) => position), ...joining].sort((a, b) => a - b);
  const out = [];
  for (const position of joining) {
    const previous = all[(all.indexOf(position) + all.length - 1) % all.length];
    const owner = (old.find(([at]) => at >= position) ?? old[0])[1];
    const first = (previous + 1) % size;
    if (first <= position) out.push([first, position, owner]);
    else out.push([first, size - 1, owner], [0, position, owner]);
  }
  return out.sort((a, b) => a[0] - b[0]);
}
```

</details>

#### Cap how much any server takes (staff)

points is a ring of at least one [position, server], all positions different. keys lists the position of each key in the order they arrive. No server may hold more than percent out of 100 of the average, rounded up: that is percent times the number of keys, divided by 100 times the number of different servers. A key goes to the first point at or after its position whose server is not full, going round. percent is a whole number, at least 100. Return the server of each key.

<details>
<summary>One solution</summary>

```js
function place(points, keys, percent) {
  const ring = [...points].sort((a, b) => a[0] - b[0]);
  const names = new Set(ring.map(([, server]) => server));
  // Whole numbers all the way, so a cap that comes out even is not pushed up by rounding.
  const cap = Math.ceil((percent * keys.length) / (100 * names.size));
  const load = new Map();
  return keys.map((key) => {
    let low = 0;
    let high = ring.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (ring[mid][0] < key) low = mid + 1;
      else high = mid;
    }
    // At least 100 percent of the average means some server always has room.
    for (let step = 0; ; step += 1) {
      const server = ring[(low + step) % ring.length][1];
      if ((load.get(server) ?? 0) < cap) {
        load.set(server, (load.get(server) ?? 0) + 1);
        return server;
      }
    }
  });
}
```

</details>

</div>
