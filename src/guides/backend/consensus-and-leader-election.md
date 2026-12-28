---
title: "Consensus and leader election"
description: "Why a cluster needs a majority to agree, what a leader does, what happens in a network split, and when you need none of it."
order: 47
checked: 2026-12-28
sources:
  - name: "The Raft consensus algorithm"
    url: https://raft.github.io/
  - name: "etcd documentation: frequently asked questions"
    url: https://etcd.io/docs/v3.6/faq/
related:
  - backend/replication-and-consistency
  - backend/locks-and-fencing
  - backend/sharding-and-partitioning
  - backend/timeouts-retries-and-breakers
---

## In brief

Several machines must agree on one history: who holds a lock, which node leads, what the configuration is, while some of them crash or lose the network. Consensus protocols such as Raft do this. You will mostly use it inside etcd, ZooKeeper or a database, and you should know what it can and cannot promise.

## How it works

- **A leader.** The members elect one. Writes go through it, and it copies its log to the followers.
- **Heartbeats.** The leader keeps telling the others it is there. A follower that hears nothing for a while starts an election.
- **A majority.** An entry counts once a quorum has it: more than half of the members. Any two majorities share a member, which is how history is not lost.
- **Failure.** A cluster of five keeps working with three. With fewer it stops accepting writes and waits, and carries on when the majority returns.
- **Size.** An even number tolerates no more failures than the odd number below it. The etcd documentation suggests no more than seven members, because each extra copy makes writes slower.

Save this as `quorum.mjs`.

```js
// A majority decides. See what that allows for each cluster size and for a split.
const quorum = (members) => Math.floor(members / 2) + 1;
for (const members of [1, 2, 3, 4, 5, 7]) {
  console.log(`${members} members: quorum ${quorum(members)}, can lose ${members - quorum(members)}`);
}
function split(members, sides) {
  return sides.map((n) => `${n} ${n >= quorum(members) ? 'can write' : 'cannot write'}`).join(', ');
}
console.log('5 split:', split(5, [3, 2]));
console.log('4 split:', split(4, [2, 2]));
console.log('5 split three ways:', split(5, [2, 2, 1]));
```

It prints:

```text
1 members: quorum 1, can lose 0
2 members: quorum 2, can lose 0
3 members: quorum 2, can lose 1
4 members: quorum 3, can lose 1
5 members: quorum 3, can lose 2
7 members: quorum 4, can lose 3
5 split: 3 can write, 2 cannot write
4 split: 2 cannot write, 2 cannot write
5 split three ways: 2 cannot write, 2 cannot write, 1 cannot write
```

The sample is arithmetic, not a protocol. It shows the rule that every guarantee rests on: without a majority, nothing is decided.

## Where it breaks in production

- **A slow disk.** A leader that takes too long to write its log delays everything, and can lose its place in an election.
- **A slow network between places.** Default timeouts meant for one data centre can cause elections again and again.
- **Two sites.** With two locations, losing the one that holds the majority stops the cluster. Three locations avoid that.
- **A client that still thinks it leads.** A process can pause, lose its lease and carry on. The resource it writes to needs a fencing number.
- **Using it as a database.** These stores are built for small, important data, not for your orders.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| 3 members | Survives one failure, cheap | Nothing spare during maintenance |
| 5 members | Survives two | Slower writes, more machines |
| Across regions | Survives a region | Each write waits for distant members |
| One database with a standby | Simple | Failover needs care to avoid two primaries |

## Interview questions

### Why an odd number of members? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A majority of four is three, so four members survive one failure, the same as three, with one more machine to run.

**Follow-ups**

- What about two members?

**Red flags**

- Saying more members is always safer

</details>

### A network split divides five nodes into three and two. What happens? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The side with three can elect a leader and accept writes. The side with two cannot commit anything and waits. When the network heals, the two catch up.

**Follow-ups**

- What do clients on the small side see?

**Red flags**

- Both sides accepting writes

</details>

### You need only one instance of a job to run. What do you use? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Prefer the database you already have: a row claimed with a unique key or a lease with a fencing number. A consensus store helps when you already run one. In all cases make the job safe to run twice.

**Follow-ups**

- What happens if the holder pauses?

**Red flags**

- A boolean in memory
- A lease with no check on the write

</details>

### When is consensus the wrong tool? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** When every node may act on its own and merge later, or when a slightly stale answer is fine. Agreement costs a round trip to a majority and stops without one.

**Follow-ups**

- Give an example where staleness is fine.

**Red flags**

- Adding a consensus cluster to avoid thinking about conflicts

</details>

## Practise

**Exercise.** In `quorum.mjs`, add a cluster of 9 split 5 and 4. Predict both sides before you run it.

**Expected result.** `5 can write, 4 cannot write`. The quorum of nine is five.
