---
title: "Design a partitioned message log"
description: "Partitions, consumer groups and offsets: what stays in order, what is delivered twice and what adding a partition moves."
order: 22
checked: 2026-12-29
sources:
  - name: "Apache Kafka: design"
    url: https://kafka.apache.org/44/design/design/
  - name: "Apache Kafka: basic operations"
    url: https://kafka.apache.org/44/operations/basic-kafka-operations/
related:
  - backend/queues-and-delivery
  - backend/webhooks-and-outbox
  - system-design/chat-messaging
---

## In brief

A message log keeps events in order, on disk, and lets several readers go through them at their own pace. To grow, it is cut into partitions. Order holds inside a partition and not across them.

Interviewers ask you to design one, or to use one in a larger design. They listen for how you choose the key, what a reader commits and what changes when you resize.

## How it works

- **Partitions.** A producer picks a partition, usually from a hash of the message key, so everything about one order lands together and stays in order.
- **Offsets.** Each message has a position in its partition. A reader keeps one number per partition: the next one to read.
- **Consumer groups.** Within a consumer group, one partition is read by one member at a time. Two groups read the same log independently. Kafka also has share groups, where several members read one partition and order is given up.
- **Replication.** Each partition has copies on several machines. A message counts as committed when the copies that are in sync have it.
- **Retention.** Messages stay for a set time or size whether or not anyone read them, so a new reader can start from the beginning.

Save this as `log.mjs`.

```js
// A partitioned log: one key always goes to one partition, and each partition has one reader.
const hash = (key) => [...key].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const produce = (events, partitions) => {
  const log = Array.from({ length: partitions }, () => []);
  for (const e of events) log[hash(e.key) % partitions].push(e);
  return log;
};

const events = ['created', 'paid', 'shipped'].flatMap((step) => ['order-1', 'order-2', 'order-3'].map((key) => ({ key, step })));
const before = produce(events, 2);
before.forEach((p, i) => console.log(`partition ${i}:`, p.map((e) => `${e.key}:${e.step}`).join(' ')));

// The team adds a partition. New events for a key may land somewhere else.
const moved = ['order-1', 'order-2', 'order-3'].filter((k) => hash(k) % 2 !== hash(k) % 3);
console.log('keys that move from 2 to 3 partitions:', moved.join(' ') || 'none');

// A reader that commits after the work sees an event again after a crash. One that commits first loses it.
function consume(commitFirst) {
  const work = [];
  let committed = 0;
  let crashed = false;
  while (committed < 3) {
    for (let at = committed; at < 3; at++) {
      if (commitFirst) committed = at + 1;
      if (at === 1 && !crashed) {
        crashed = true;
        if (!commitFirst) work.push(at); // the work was done, the commit was not
        break;
      }
      work.push(at);
      if (!commitFirst) committed = at + 1;
    }
  }
  return work.join(',');
}
console.log('commit after the work, handled:', consume(false));
console.log('commit before the work, handled:', consume(true));
```

It prints:

```text
partition 0: order-2:created order-2:paid order-2:shipped
partition 1: order-1:created order-3:created order-1:paid order-3:paid order-1:shipped order-3:shipped
keys that move from 2 to 3 partitions: order-1 order-2 order-3
commit after the work, handled: 0,1,1,2
commit before the work, handled: 0,2
```

Each order stays in sequence inside its partition. The last two lines are the choice every reader makes: handle message 1 twice, or not at all.

## Where it breaks in production

- **Committing at the wrong moment.** Commit after the work and a crash repeats it. Commit before and a crash skips it. Most systems take the repeat and make the work safe to do twice.
- **Adding partitions.** The key to partition mapping changes, so one order can have old events in one place and new ones in another, read by different workers.
- **A hot key.** One busy customer fills one partition while the others idle. More members do not help.
- **More members than partitions.** In a consumer group the extra ones have nothing to read.
- **A poison message.** One that always fails blocks everything behind it in its partition. Move it aside after a few tries and alert.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Key by entity | Order where it matters | Uneven partitions |
| No key | Even spread | No order between related events |
| Many partitions from the start | Room to add readers | More files, more work on failover |
| Log with consumer groups | Replay, many readers | No per message acknowledgement or delay |
| Task queue | Per message retry, priority and delay | Order and replay are weak |

## Interview questions

### What ordering does a partitioned log give you? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Order within one partition only. So I key by the thing whose events must stay in sequence, such as the order id.

**Follow-ups**

- What if you need one global order?
- What happens with no key?

**Red flags**

- Says the whole topic is ordered.
- Keys by a timestamp.

</details>

### A consumer crashed and a customer got two emails. Why, and what do you change? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** It did the work and died before committing its offset, so the next member did it again. I keep that order and send a key derived from the message to an email service that drops repeats. A table of my own cannot close the gap between sending and recording, so without that service I accept a rare duplicate.

**Follow-ups**

- Why not commit first?
- What if the email service cannot drop repeats?

**Red flags**

- Promises exactly once from the broker for an outside effect.
- Commits before working and does not mention loss.

</details>

### Traffic grew tenfold. How do you add capacity without breaking order? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** I first check whether the limit is the readers, the partitions or one hot key. Adding partitions remaps keys, so for keyed topics I plan it: create a new topic with the new count, pause the producers and point them at it, wait until the group has committed up to the end of the old topic, then start consumers on the new one. A hot key can be split only by a finer key whose parts need no shared order. Otherwise the events need sequence numbers and a step that reorders them.

**Follow-ups**

- How do you know the old topic is drained?
- What would you do on day one to avoid this?

**Red flags**

- Adds partitions to a keyed topic and says nothing about order.
- Adds consumers beyond the partition count.

</details>

## Practise

**Exercise.** In the sample, change `produce(events, 2)` to use 3 partitions. Say where each order lands before you run it.

**Expected result.** Each order gets a partition of its own: order-1 in partition 0, order-2 in 1 and order-3 in 2. All three moved from where two partitions had them.
