---
title: "Design an ID generator"
description: "Unique IDs without a central counter: random or time ordered, 64 or 128 bits, clock steps, sequence overflow and why JavaScript must get strings."
order: 13
checked: 2026-12-28
sources:
  - name: "RFC 9562: UUIDs"
    url: https://www.rfc-editor.org/rfc/rfc9562.html
  - name: "Twitter Snowflake, 2010 README"
    url: https://github.com/twitter-archive/snowflake/tree/snowflake-2010
related:
  - system-design/url-shortener
  - system-design/chat-messaging
  - backend/schema-design
  - backend/sharding-and-partitioning
---

## In brief

Many machines must create IDs that never collide, without asking one another. The choices are random identifiers, or a timestamp followed by something unique to the machine. Time ordered IDs keep database indexes tidy and reveal when a thing was made.

## How it works

- **Ask what is needed.** Unique only, or also sortable by time? Secret or guessable? How many a second? How many bits?
- **Random UUIDs** need no coordination and arrive in no order.
- **UUIDv7,** defined in RFC 9562, starts with a Unix timestamp in milliseconds, so values sort roughly by creation time. Order within one millisecond is guaranteed only if the generator adds a counter.
- **A Snowflake style ID** packs milliseconds, a machine number and a sequence into 64 bits. Twitter's used 41, 10 and 12 bits: 1,024 machines, 4,096 IDs per millisecond each, about 69 years.
- **Give each machine its own number,** and never two at once.
- **Handle the clock.** If it steps back, wait or refuse.
- **Send them as strings** to browsers.

Save this as `ids.mjs`.

```js
// Ids that sort by time: 41 bits of milliseconds, 10 bits of machine, 12 bits of sequence.
const EPOCH = 1_700_000_000_000n;

function createIds(machine, clock) {
  let last = -1n;
  let sequence = 0n;
  return () => {
    const now = BigInt(clock());
    if (now < last) throw new Error(`clock went back ${last - now} ms`);
    if (now === last && sequence === 4095n) throw new Error('out of ids for this millisecond');
    sequence = now === last ? sequence + 1n : 0n;
    last = now;
    return ((now - EPOCH) << 22n) | (BigInt(machine) << 12n) | sequence;
  };
}

let time = 1_800_000_000_000;
const next = createIds(7, () => time);
const a = next();
const b = next();
time += 1;
const c = next();
console.log('sort in creation order:', a < b && b < c);
console.log('the first two differ by', String(b - a));
console.log('as JavaScript numbers they are equal:', Number(a) === Number(b));
time -= 1;
try {
  console.log('the clock steps back and the first id repeats:', next() === a);
} catch (error) {
  console.log(error.message);
}
```

It prints:

```text
sort in creation order: true
the first two differ by 1
as JavaScript numbers they are equal: true
clock went back 1 ms
```



## Where it breaks in production

- **JavaScript numbers.** Whole numbers are exact only up to 2 to the power 53, so two different IDs compare equal.
- **The clock steps back** and IDs repeat. After a restart the last time is forgotten, so persist it or wait.
- **Sequence overflow** that wraps to zero in the same millisecond.
- **Two machines with one number** after a bad deploy.
- **Sorting is only rough** across machines, because their clocks differ. It is not the order of events.
- **IDs used as secrets.** A time ordered ID is easy to guess near.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Database sequence | Small and ordered | A central point |
| Random UUID | No coordination | 128 bits, scattered index inserts |
| UUIDv7 | Ordered, standard | 128 bits, shows creation time |
| Snowflake style | 64 bits, ordered | Machine numbers and clock care |

## Interview questions

### Generate IDs across many servers. What do you propose? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Clarify ordering, size and secrecy. If 128 bits are fine, use UUIDv7 and no coordination. If 64 bits are needed, use time, machine and sequence, and explain how machine numbers are assigned and how clock problems are handled.

**Follow-ups**

- How many IDs a second?
- What if the clock jumps?

**Red flags**

- A single counter with no failover story
- Ignoring clocks

</details>

### An ID from your API does not match the one in the database. Why? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A 64 bit integer in JSON was read as a JavaScript number and rounded. Send IDs as strings, keep them as strings in the client, and use BigInt only if arithmetic is needed.

**Follow-ups**

- How do you find affected data?
- How do you change the API safely?

**Red flags**

- Blaming the database
- Rounding it back

</details>

### Why do time ordered keys help a database? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** New keys land near each other at one end of a B-tree index, so fewer pages are touched and caching works better than with random keys. The other side is that all inserts hit that end, which can matter in a sharded store that splits by key range.

**Follow-ups**

- What would you shard by?
- Does it leak anything?

**Red flags**

- Claiming there is no downside
- No idea how an index is stored

</details>

## Practise

**Exercise.** In `ids.mjs`, delete the line that throws when the clock goes back.

**Expected result.** The last line prints "the clock steps back and the first id repeats: true".
