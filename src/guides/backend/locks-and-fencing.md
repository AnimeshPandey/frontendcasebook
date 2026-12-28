---
title: "Locks, leases and fencing tokens"
description: "A distributed lock is a lease that can run out while you still believe you hold it. Learn why, what a fencing token fixes and when to skip the lock."
order: 36
checked: 2026-12-28
sources:
  - name: "Redis: distributed locks"
    url: https://redis.io/docs/latest/develop/clients/patterns/distributed-locks/
  - name: "etcd: why etcd, notes on locks"
    url: https://etcd.io/docs/v3.6/learning/why/
  - name: "Jepsen: etcd 3.4.3"
    url: https://jepsen.io/analyses/etcd-3.4.3
  - name: "PostgreSQL: explicit locking"
    url: https://www.postgresql.org/docs/current/explicit-locking.html
  - name: "Kubernetes: leases"
    url: https://kubernetes.io/docs/concepts/architecture/leases/
related:
  - backend/idempotency-keys
  - backend/transactions-and-isolation
  - backend/replication-and-consistency
---

## In brief

A lock inside one process is held until you release it. A lock across machines must be able to end without its holder, by expiry or a lost session, or a crashed holder keeps it forever. The expiring kind is a **lease**: yours for a while. Your process can be paused for longer than that while, then wake up still believing it holds the lock. Anything that must not happen twice needs a second guard where the data lives.

## How it works

- **Take.** Set a key only if it is absent, with an expiry. In Redis that is `SET key value NX PX 30000`.
- **Release only your own.** Store a random value, and delete the key only if it still holds that value, in one script. Otherwise a slow holder can delete the next holder's lock.
- **Renew.** A holder extends the lease while it works. A Kubernetes `Lease` object records `holderIdentity`, `leaseDurationSeconds` and `renewTime`, and is used for leader election.
- **In a database.** PostgreSQL has advisory locks, held for a session or a transaction, and row locks such as `SELECT ... FOR UPDATE`. They end with the session or transaction instead of on a timer.
- **Fence.** Each grant comes with a number that only goes up. The store refuses a write that carries a number lower than one it has already seen. In etcd the key's revision can serve as that number.

Save this as `fence.mjs`.

```js
function lockService(ttl) {
  let until = 0;
  let token = 0;
  return {
    acquire(now) {
      if (now < until) return null;
      until = now + ttl;
      token += 1;
      return token;
    },
  };
}

function storage(checkToken) {
  let highest = 0;
  return {
    write(token) {
      if (checkToken && token < highest) return 'refused';
      highest = Math.max(highest, token);
      return 'written';
    },
  };
}

for (const checkToken of [false, true]) {
  const locks = lockService(10);
  const store = storage(checkToken);
  const a = locks.acquire(0); // A holds the lock until time 10
  // A is now paused: a long garbage collection, a slow disk, a frozen VM
  const b = locks.acquire(12); // the lease ran out, so B gets the lock
  const first = store.write(b); // at time 13
  const late = store.write(a); // at time 14, A wakes and believes it still holds the lock
  console.log(`${checkToken ? 'with' : 'without'} a token check: B ${first}, then A ${late}`);
}
```

It prints:

```text
without a token check: B written, then A written
with a token check: B written, then A refused
```

The first run has a lock and still writes twice. The second refuses the old holder because the store compares numbers.

## Where it breaks in production

- **A pause past the expiry.** Garbage collection, a slow disk or a frozen virtual machine. The sample shows both writes landing when the store does not check.
- **Locks that are not exclusive.** Jepsen's test of etcd 3.4.3 found that several clients could hold the same lock at once, worst with lease times of 1 to 3 seconds, and even in a healthy cluster.
- **Failover.** A Redis replica is updated asynchronously. If the primary dies before the copy arrives, the new primary does not know about the lock.
- **The check comes too early.** "Is the lock still mine?" followed by a write leaves a gap. The check has to be part of the write.
- **The store has not seen the new number yet.** A fencing check only refuses an old holder after the newer one has written. Let a new holder register its number first.
- **The other side is not yours.** An email or payment API will not check your token. If it accepts an [idempotency key](/guides/backend/idempotency-keys/), send one that both holders would build the same way.

## Trade-offs

| Choice | Good for | Weak at |
|---|---|---|
| Database row or advisory lock | Work that stays in that database | Long work holds a connection |
| Redis key with expiry | Cheaply avoiding duplicate work | Correctness under failover and pauses |
| etcd or ZooKeeper lease | Leader election, with a number to fence with | Another cluster to run |
| No lock: unique constraint, compare and set, idempotency key | Correctness | The data model has to carry it |
| One consumer for each queue partition | Keeping order for a key | One slow item blocks its partition |

Ask what happens if two holders run at once. If the answer is some wasted work, a simple lease is fine. If it is money or damaged data, put the guard in the write.

## Interview questions

### Why does a distributed lock need an expiry? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The holder can crash or be cut off, and nothing else can release the lock for it. The expiry frees it. The price is that a slow holder can lose the lock while it is still working.

**Follow-ups**

- How long should the expiry be?

**Red flags**

- Saying the holder will always release it in a `finally` block.

</details>

### A nightly job must run once, and there are five servers. How? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Insert a row keyed by the job and the date into a table with a unique constraint. The server whose insert succeeds runs it. The row holds an owner, a heartbeat time and an attempt number. Another server takes over a stale row with a conditional update that raises the number. Record progress and make the steps safe to repeat.

**Follow-ups**

- The server dies halfway. Who notices?
- The job now takes longer than a day.

**Red flags**

- Picking the first server by name.
- A lock with no expiry.

</details>

### Your worker holds a lock, pauses for a minute, then writes. What stops the damage? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The lock does not. The write has to carry something the store can check: a fencing token, or the version of the row it read. An old value is refused.

**Follow-ups**

- The store is a third party API.
- Where does the number come from?

**Red flags**

- Checking the lock just before writing.
- Making the expiry very long and calling it solved.

</details>

### A team asks for a lock service that every service can use. What do you ask them? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** What each lock protects, and what happens if two holders run. Whether a constraint or a conditional write already does the job. What callers do when the lock service is down. Who is on call for it.

**Follow-ups**

- Which of these need fencing?

**Red flags**

- Offering one lock service for both convenience and money without saying which guarantees it gives.

</details>

## Practise

**Exercise.** In `fence.mjs`, let A wake and write at time 12, before B writes. Predict the output of both runs. Then make `acquire` tell the store the new number, so that A is refused even when it writes first.

**Expected result.** At first A's early write is accepted in both runs, because the store has not seen a newer number. Once taking the lock also registers the number with the store, the run with the check refuses A.
