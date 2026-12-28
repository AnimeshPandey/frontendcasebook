---
title: "Modelling data for a key-value store"
description: "Start from the questions you will ask, choose a partition key that spreads the load, and know which reads can be out of date."
order: 48
checked: 2026-12-28
sources:
  - name: "DynamoDB: partition key design"
    url: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-design.html
  - name: "DynamoDB: burst and adaptive capacity"
    url: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/burst-adaptive-capacity.html
  - name: "DynamoDB: global secondary indexes"
    url: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/GSI.html
  - name: "DynamoDB: read consistency"
    url: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.ReadConsistency.html
  - name: "DynamoDB: condition expressions"
    url: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Expressions.ConditionExpressions.html
related:
  - backend/schema-design
  - backend/sharding-and-partitioning
  - backend/indexes-and-query-plans
  - backend/replication-and-consistency
  - system-design/capacity-estimates
---

## In brief

A relational schema describes the data and lets you ask new questions later. A key-value store works the other way round: you write down the questions first and shape the keys to answer them. The examples use DynamoDB.

## How it works

- **Partition key.** It decides where an item lives. Each partition is designed for at most 3,000 read units and 1,000 write units a second, and one item cannot go past that. Items that share a partition key can sometimes be split across partitions by sort key. This does not help when the sort key only goes up, such as a time, or when the table has a local secondary index.
- **Sort key.** Items with one partition key are kept in order, so `customer#42` with dates as sort keys answers "their latest orders" in one query.
- **Secondary index.** Another key over the same items. A global secondary index is updated after the table, so its reads are eventually consistent.
- **Reads.** A read of the table is eventually consistent unless you ask for a strongly consistent one.
- **Conditions.** A write can say "only if this item does not exist" or "only if the version is still 3", which replaces a lock for many cases.

Save this as `hotkey.mjs`.

```js
// 3000 small orders arrive in one second. Count the writes that land on the busiest key.
const LIMIT = 1000; // write units a second that one partition is designed for
const orders = Array.from({ length: 3000 }, (_, id) => ({ id, customer: `c${id % 500}`, day: '2026-12-28' }));
function busiest(key) {
  const writes = new Map();
  for (const order of orders) writes.set(key(order), (writes.get(key(order)) ?? 0) + 1);
  return Math.max(...writes.values());
}
const designs = {
  'day': (o) => o.day,
  'customer': (o) => o.customer,
  'day and shard': (o) => `${o.day}#${o.id % 10}`,
};
for (const [name, key] of Object.entries(designs)) {
  const n = busiest(key);
  console.log(`${name}: busiest key gets ${n} writes${n > LIMIT ? ', over the limit' : ''}`);
}
```

It prints:

```text
day: busiest key gets 3000 writes, over the limit
customer: busiest key gets 6 writes
day and shard: busiest key gets 300 writes
```

The limit is the figure AWS documents for one partition, for items of up to 1 KB. The key named after the day takes every write. If the sort key is the order time, more partitions do not help.

## Where it breaks in production

- **A hot key.** Today's date as the partition key sends every new order to one place. Adding a suffix spreads writes, and then a read of the day has to ask every suffix.
- **A new question.** "All orders over 500" was not planned for, and answering it means reading everything or adding an index.
- **Reading your own write.** A list read from a global secondary index straight after saving may not show the new item.
- **Lost updates.** Two readers change the same item and the later write wins. Use a version number in a condition.
- **Large items.** Capacity is counted by size, so a big document costs many units every time.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Key-value store | Predictable speed at large scale | Questions fixed early, no joins |
| Relational database | New questions any time, constraints | Scaling writes past one primary takes work |
| Strongly consistent read | Current value | Twice the read units, not on global indexes |
| Copying data into items | One read answers a screen | Updates must reach every copy |

## Interview questions

### What is a partition key? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The part of the key that decides which partition holds the item. Requests that share it go to the same place.

**Follow-ups**

- Why does that matter for load?

**Red flags**

- Calling it just a unique id

</details>

### Design keys for a chat: messages by conversation, newest first. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Partition by conversation id and sort by time with a tie breaker. Listing a person's conversations is a second question and needs its own items or an index.

**Follow-ups**

- What if one conversation is huge?
- How do you page?

**Red flags**

- One partition for all messages
- Filtering after reading everything

</details>

### How do you stop two people booking the same slot? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Write an item keyed by the slot with a condition that it does not exist. One write succeeds and the other is refused.

**Follow-ups**

- What if the client retries?

**Red flags**

- Read first, then write without a condition

</details>

### When would you refuse a key-value store? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** When the questions are not known yet, when reports join many things, or when the size never needs it. A relational database is the safer default and the choice is expensive to reverse.

**Follow-ups**

- How would you move later?

**Red flags**

- Choosing it for speed with no numbers

</details>

## Practise

**Exercise.** In `hotkey.mjs`, change the shard count from 10 to 2. Predict the busiest key before you run it.

**Expected result.** `day and shard: busiest key gets 1500 writes, over the limit`. Two suffixes are not enough for 3,000 writes in a second.
