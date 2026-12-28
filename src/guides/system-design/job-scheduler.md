---
title: "Design a job scheduler"
description: "Run work at a set time, once in effect, across many workers: claiming jobs, leases, retries, missed runs and what you can promise."
order: 7
checked: 2026-12-28
sources:
  - name: "PostgreSQL: SELECT, the locking clause"
    url: https://www.postgresql.org/docs/current/sql-select.html
  - name: "Kubernetes: CronJob"
    url: https://kubernetes.io/docs/concepts/workloads/controllers/cron-jobs/
related:
  - backend/queues-and-delivery
  - backend/idempotency-keys
  - backend/locks-and-fencing
  - backend/consensus-and-leader-election
  - system-design/notifications
---

## In brief

Send this report at nine, charge this card on the first, retry that call in an hour. The design has three questions: where the schedule is kept, how one worker takes a job, and what happens when that worker dies. Promise **at least once** and make the work safe to repeat.

## How it works

- **Store the schedule.** A table of jobs with the next run time, a status and a count of attempts, indexed on the next run time.
- **Claim.** A worker takes due rows and writes a lease on them. In PostgreSQL, `FOR UPDATE SKIP LOCKED` lets many workers each lock different rows without waiting for one another.
- **Do the work outside that transaction**, with a key made from the job and its scheduled time, so the receiver can refuse a repeat.
- **Finish or retry.** Mark it done. To retry, keep the scheduled time, which is part of the key, and put the delayed time in a separate column, with a growing delay. After a limit, put it aside for a person.
- **Recurring jobs.** When one run is taken, add a new row for the next one. Work out its time from the schedule, not from when this run ended, or the time drifts.

Save this as `claim.mjs`.

```js
// Workers claim due jobs with a lease. One dies after the effect and before saying so.
const jobs = [{ id: 'a', runAt: 0 }, { id: 'b', runAt: 0 }, { id: 'c', runAt: 5 }];
const sent = new Set(); // stands for the receiver refusing a key it has seen

function claim(now, lease = 10) {
  const job = jobs.find((j) => !j.done && j.runAt <= now && !(j.until > now));
  if (job) job.until = now + lease;
  return job;
}

function run(worker, now, { dies = false } = {}) {
  const job = claim(now);
  if (!job) return console.log(`${now}s ${worker}: nothing due`);
  const key = `${job.id}@${job.runAt}`;
  console.log(`${now}s ${worker}: ${sent.has(key) ? 'already sent' : 'sends'} ${job.id}`);
  sent.add(key);
  if (dies) console.log(`${now}s ${worker}: dies before marking ${job.id} done`);
  else job.done = true;
}

run('w1', 0, { dies: true });
run('w2', 1);
run('w3', 2);
run('w3', 5);
run('w2', 11);
```

It prints:

```text
0s w1: sends a
0s w1: dies before marking a done
1s w2: sends b
2s w3: nothing due
5s w3: sends c
11s w2: already sent a
```

At 11s the lease on `a` has ended, so it is claimed again. The work already happened, and the key is what tells the second worker so.

## Where it breaks in production

- **The worker dies after the effect.** The lease runs out and the job runs again. Only the key stops a second email.
- **A lease shorter than the job.** A second worker starts while the first is still going. Renew the lease while working, and check it on write.
- **Everything due at nine.** Spread start times where nobody minds, and limit how fast workers take jobs.
- **Downtime.** On restart, decide for each job whether a missed run is run late, once, or skipped. Kubernetes has a deadline setting for this.
- **Time zones.** A job at 02:30 local time may not exist, or may happen twice, on the day the clocks change.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Table in your database | Jobs are saved with your data in one transaction | The database carries the polling |
| A queue with delayed messages | Scales, no polling | Harder to list, change or cancel a job |
| Platform cron | Nothing to build | The Kubernetes one can create two jobs or none, so work must be safe to repeat |
| One scheduler process | Simple | It stops with that process unless a standby can take over |

## Interview questions

### Why not use a timer inside the web server? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** It is lost on restart and every copy of the server has its own, so the work runs several times or not at all.

**Follow-ups**

- What changes with three copies?

**Red flags**

- Assuming there will only ever be one copy

</details>

### How do ten workers take jobs without taking the same one? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Each claims rows in a short transaction that locks them and skips locked ones, then writes a lease. The claim is atomic, the work happens after.

**Follow-ups**

- Why not hold the transaction while working?

**Red flags**

- Reading due jobs and then updating them in a second step with no lock

</details>

### Can you promise a job runs exactly once? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Not across a crash: the worker cannot act and record in one step when the effect is elsewhere. Run at least once and make the effect refuse repeats.

**Follow-ups**

- Where does the key come from?
- What if the receiver has no keys?

**Red flags**

- Saying a lock guarantees it

</details>

### The system was down from two to four. What runs? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** That is a product decision per job: a report may run once, late, a reminder for a passed meeting should not. Store the policy with the job and cap the catch up rate.

**Follow-ups**

- How do you stop a flood on restart?

**Red flags**

- Running every missed instance at once

</details>

## Practise

**Exercise.** In `claim.mjs`, shorten the default lease to 2 seconds. Predict which worker touches job `a` again, when, and what happens at 11s.

**Expected result.** At 2s `w3` takes `a` and prints `already sent`, because the lease has run out. It marks `a` done, so at 11s `w2` finds nothing due.
