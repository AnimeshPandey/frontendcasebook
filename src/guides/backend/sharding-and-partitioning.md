---
title: "Partitioning and sharding"
description: "Split a table or spread it over servers. Choose the key, avoid hot spots and add a shard without moving most of the data."
order: 38
checked: 2026-12-28
sources:
  - name: "PostgreSQL: table partitioning"
    url: https://www.postgresql.org/docs/current/ddl-partitioning.html
  - name: "Amazon DynamoDB: partition key design"
    url: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-design.html
  - name: "Vitess: sharding"
    url: https://vitess.io/docs/reference/features/sharding/
related:
  - backend/replication-and-consistency
  - backend/indexes-and-query-plans
  - system-design/capacity-estimates
---

## In brief

Partitioning splits one large table into pieces inside one database. Sharding spreads the pieces over several servers. Both depend on the key: it decides whether load spreads evenly and whether a query touches one piece or all of them. Shard last, after indexes, a bigger machine, caching and read replicas.

## How it works

- **Range.** By date or id range. Old data is cheap to remove: PostgreSQL notes that dropping a partition is far faster than a bulk delete.
- **Hash.** A hash of the key picks the piece. Spreads well, loses range order.
- **Directory.** A table says where each tenant lives. Flexible, and one more thing to keep available.
- **Pruning and routing.** A query with the key in its filter reads only the pieces that can match. Without it, every piece is asked.
- **Adding capacity.** With `hash % count`, most keys change place when the count changes. A hash ring moves only the share the new shard takes over.

Save this as `shards.mjs`.

```js
import { createHash } from 'node:crypto';

const hash = (text) => createHash('sha256').update(text).digest().readUInt32BE(0);
const keys = Array.from({ length: 10000 }, (_, i) => `customer-${i}`);

const modulo = (count) => (key) => hash(key) % count;

function ring(count, points = 100) {
  const marks = [];
  for (let shard = 0; shard < count; shard++) {
    for (let p = 0; p < points; p++) marks.push([hash(`shard-${shard}-${p}`), shard]);
  }
  marks.sort((a, b) => a[0] - b[0]);
  return (key) => (marks.find(([at]) => at >= hash(key)) ?? marks[0])[1];
}

for (const [name, place] of [['modulo', modulo], ['hash ring', ring]]) {
  const before = place(4);
  const after = place(5);
  const moved = keys.filter((key) => before(key) !== after(key)).length;
  console.log(`${name}: adding a fifth shard moves ${Math.round(moved / 100)}% of the keys`);
}
```

It prints:

```text
modulo: adding a fifth shard moves 80% of the keys
hash ring: adding a fifth shard moves 20% of the keys
```

Modulo moves 80 percent of the keys and the ring 20 percent, which is about the share a fifth shard should take.

## Where it breaks in production

- **A hot key.** One tenant or one popular item takes most of the traffic. DynamoDB's guidance is to design for uniform activity across partition keys.
- **Queries without the key.** A report over all customers asks every shard and is as slow as the slowest.
- **Constraints across shards.** A unique index on one shard says nothing about the others. In PostgreSQL, a unique constraint on a partitioned table must include the partition key columns.
- **Transactions across shards.** They need coordination or a [saga](/guides/backend/sagas/).
- **Moving data while serving.** Copy, keep the copy in step, check it, then switch. Vitess reshards this way while the old shards keep serving, and the switch itself stops writes for a few seconds.

## Trade-offs

| Key | Good for | Bad for |
|---|---|---|
| Tenant id | Keeping a customer's data together | One very large customer |
| User id hash | Even spread | Queries across users |
| Time | Removing old data | All new writes land in one place |
| Tenant id and a bucket | Splitting large tenants | Reads for that tenant ask several shards |

## Interview questions

### What is the difference between partitioning and sharding? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Partitioning splits a table inside one database server. Sharding places the parts on different servers, which adds routing and loses some single database guarantees.

**Follow-ups**

- Why partition at all on one server?

**Red flags**

- Using the words for replicas.

</details>

### Choose a shard key for a business tool with many customers. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Usually the customer id, because most queries are inside one customer and it keeps their data together. Then plan for the customer that is far larger than the rest.

**Follow-ups**

- What queries does this make hard?

**Red flags**

- A timestamp, because it is easy.

</details>

### One customer is 40 percent of your traffic. What do you do? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Measure first. Then give them their own shard, or split their data by a second key such as account or bucket, and use caching and replicas for reads. Put a limit on what one tenant can consume.

**Follow-ups**

- Splitting means a query now asks ten buckets.

**Red flags**

- Adding shards and hoping the hash spreads one key.

</details>

### Reshard a live system from four to eight shards. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Copy each range to its new home while writes continue, apply the changes that arrive, compare the two, switch reads, then writes, with a way back: keep the old shards updated from the new ones until you are sure. Rehearse it and set a stop rule.

**Follow-ups**

- How do you know the copy is correct?

**Red flags**

- A maintenance window with a script and no verification.

</details>

## Practise

**Exercise.** Change the ring to use 5 shards and print the share of keys on each, once with 1 point per shard and once with 100.

**Expected result.** With one point the shares are very uneven, here from 1 to 55 percent. With 100 points they are all between 18 and 22 percent.
