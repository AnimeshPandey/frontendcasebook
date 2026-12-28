---
title: "Design a leaderboard"
description: "Rank millions of players: sorted sets, counting by score, ties, pages around one player, time windows and cheating."
order: 14
checked: 2026-12-28
sources:
  - name: "Redis: sorted sets"
    url: https://redis.io/docs/latest/develop/data-types/sorted-sets/
  - name: "PostgreSQL: window functions"
    url: https://www.postgresql.org/docs/current/functions-window.html
related:
  - system-design/news-feed
  - system-design/rate-limiter
  - backend/indexes-and-query-plans
  - backend/key-value-data-modelling
---

## In brief

A leaderboard answers three questions quickly: who is at the top, where am I, and who is near me. Writing a score is easy. Finding one player's rank among millions is the part that needs a structure built for it.

## How it works

- **Ask the shape.** Players, updates a second, score range, one board or many, and whether ranks must be exact.
- **A sorted set** keeps members ordered by score, with updates and rank lookups in logarithmic time. Members with equal scores are ordered by name.
- **In SQL,** `rank()` gives equal scores the same rank and leaves a gap after them, and `dense_rank()` leaves none. Counting higher scores for one player needs an index and still grows with rank.
- **Counting by score** works when scores are whole numbers in a small range, as the sample does.
- **Time windows** get their own board per day or week.
- **Approximate far down.** Exact ranks for the top, a percentile for the rest.
- **Keep the record elsewhere,** so a lost board can be rebuilt.

Save this as `ranks.mjs`.

```js
// A player's rank when scores are whole numbers in a known range: a Fenwick tree counts players per score.
function createBoard(maxScore) {
  const tree = new Int32Array(maxScore + 2);
  const scores = new Map();
  const add = (score, delta) => { for (let i = score + 1; i < tree.length; i += i & -i) tree[i] += delta; };
  const upTo = (score) => { let n = 0; for (let i = score + 1; i > 0; i -= i & -i) n += tree[i]; return n; };
  return {
    set(player, score) {
      if (!Number.isInteger(score) || score < 0 || score > maxScore) throw new RangeError('score out of range');
      if (scores.has(player)) add(scores.get(player), -1);
      scores.set(player, score);
      add(score, 1);
    },
    // One plus the number of players with a strictly higher score.
    rank: (player) => (scores.has(player) ? 1 + scores.size - upTo(scores.get(player)) : null),
  };
}

const board = createBoard(100);
for (const [player, score] of [['ana', 50], ['bo', 70], ['cy', 70], ['di', 10]]) board.set(player, score);
const show = () => console.log(['ana', 'bo', 'cy', 'di'].map((p) => `${p} ${board.rank(p)}`).join(', '));
show();
board.set('ana', 90);
show();

let seed = 5;
const random = (n) => (seed = (seed * 48271) % 2147483647) % n;
const big = createBoard(20);
const truth = new Map();
for (let step = 0; step < 3000; step++) {
  const player = random(30);
  const score = random(21);
  big.set(player, score);
  truth.set(player, score);
  const expected = 1 + [...truth.values()].filter((s) => s > score).length;
  if (big.rank(player) !== expected) throw new Error(`wrong rank at step ${step}`);
}
console.log('matched a full count after each of 3000 updates');
```

It prints:

```text
ana 3, bo 1, cy 1, di 4
ana 1, bo 2, cy 2, di 4
matched a full count after each of 3000 updates
```



## Where it breaks in production

- **Ties decided by accident.** Say whether equal scores share a rank or the earlier one wins, and encode it.
- **Sorting everything on each request.**
- **Trusting the client's score.** Compute or verify it on the server.
- **Pages that shift** while a person scrolls.
- **One huge key** that cannot be split across servers.
- **Resets** at midnight, in whose time zone?

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Sorted set in memory | Fast ranks and pages | Memory, and a copy to keep in step |
| SQL with an index | One source of truth | Ranking deep players is slow |
| Counts per score | Small and fast | Bounded whole number scores only |
| Percentiles from buckets | Scales far | Not an exact rank |

## Interview questions

### Design a game leaderboard for millions of players. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Store scores durably, maintain a sorted set per board for reads, update both from one event, and serve top, own rank and neighbours from the set. Cover ties, rebuilds, cheating and seasonal boards.

**Follow-ups**

- What if the set is lost?
- How do you shard it?

**Red flags**

- ORDER BY over everything per request
- Client supplied ranks

</details>

### The board no longer fits on one machine. What then? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Split by board first. For one huge board, split by score range so a rank is the count above plus the position within, or keep per shard counts. Or give exact ranks near the top and percentiles elsewhere, which users often accept.

**Follow-ups**

- How do you rebalance ranges?
- What does a cross shard query cost?

**Red flags**

- Sharding by player id with no way to rank
- No mention of approximation

</details>

### Two players have the same score. Who is first? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** It is a product decision: share the rank, or break ties by who reached it first. Whatever it is, make the stored order express it, and test it.

**Follow-ups**

- How do you encode time in the order?
- What is the rank after a tie?

**Red flags**

- Leaving it to chance
- Not noticing the question

</details>

## Practise

**Exercise.** In `ranks.mjs`, change `upTo(scores.get(player)) : null` to `upTo(scores.get(player) - 1) : null`.

**Expected result.** The first line becomes `ana 4, bo 3, cy 3, di 5`, because players now count themselves and their equals as ahead, and the full count stops the script at step 0.
