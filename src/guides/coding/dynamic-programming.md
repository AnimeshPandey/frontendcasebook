---
title: "Dynamic programming for interviews"
description: "Find the repeated subproblem, define the state, write the recurrence, fill a table, and know when a greedy choice gives the wrong answer."
order: 14
checked: 2026-12-28
sources:
  - name: "NIST: dynamic programming"
    url: https://xlinux.nist.gov/dads/HTML/dynamicprog.html
  - name: "NIST: memoize"
    url: https://xlinux.nist.gov/dads/HTML/memoize.html
  - name: "Python: functools.cache"
    url: https://docs.python.org/3/library/functools.html
related:
  - coding/binary-search-on-the-answer
  - coding/graph-search
  - coding/sliding-window
  - coding/python-for-typescript-engineers
---

## In brief

Dynamic programming solves a problem by saving the answers to smaller ones. You need it when a plain recursive solution solves the same smaller problem again and again. The work is in naming that smaller problem.

## How it works

- **Spot it.** The question asks for a best value or a count of ways, each step makes a choice, and different choices lead back to the same situation.
- **Name the state.** The fewest things that describe what is left. Here it is the amount.
- **Write the recurrence.** `best(a)` is one more than the smallest `best(a - coin)` over the coins that fit.
- **Set the base case.** `best(0)` is 0, and an impossible amount stays at infinity.
- **Choose a direction.** Top down is the recursion plus a cache, which Python gives you as `functools.cache`. Bottom up fills a table in an order where each entry's inputs are ready.
- **Count the cost.** States times choices: here the amount times the number of coins.
- **Check against brute force** on small random inputs.

Save this as `coins.mjs`.

```js
// Fewest coins for an amount: greedy, plain recursion and a table.
const greedy = (coins, amount) => {
  let used = 0;
  for (const coin of [...coins].sort((a, b) => b - a)) while (amount >= coin) { amount -= coin; used++; }
  return amount === 0 ? used : Infinity;
};

let calls = 0;
const plain = (coins, amount) => {
  calls++;
  let best = amount === 0 ? 0 : Infinity;
  for (const coin of coins) if (coin <= amount) best = Math.min(best, 1 + plain(coins, amount - coin));
  return best;
};

// best[a] is the fewest coins for amount a, built from smaller amounts.
function table(coins, amount) {
  const best = new Array(amount + 1).fill(Infinity);
  best[0] = 0;
  for (let a = 1; a <= amount; a++)
    for (const coin of coins) if (coin <= a) best[a] = Math.min(best[a], best[a - coin] + 1);
  return best[amount];
}

console.log(`greedy, 6 from 1,3,4: ${greedy([1, 3, 4], 6)} coins`);
console.log(`table,  6 from 1,3,4: ${table([1, 3, 4], 6)} coins`);
calls = 0;
plain([1, 3, 4], 30);
console.log(`plain recursion for 30 made ${calls} calls; the table fills 30 cells`);

let seed = 7;
const random = (n) => (seed = (seed * 48271) % 2147483647) % n;
let greedyWrong = 0;
for (let run = 0; run < 500; run++) {
  const coins = [1, 2 + random(6), 5 + random(8)];
  const amount = random(18);
  const truth = plain(coins, amount);
  if (table(coins, amount) !== truth) throw new Error('the table is wrong');
  if (greedy(coins, amount) !== truth) greedyWrong++;
}
console.log(`table matched plain recursion on 500 cases; greedy was wrong on ${greedyWrong}`);
```

It prints:

```text
greedy, 6 from 1,3,4: 3 coins
table,  6 from 1,3,4: 2 coins
plain recursion for 30 made 2550408 calls; the table fills 30 cells
table matched plain recursion on 500 cases; greedy was wrong on 29
```



## Where it breaks in production

- **Greedy by habit.** Taking the largest coin first fails for 6 from 1, 3 and 4.
- **A state that is too small.** If the answer depends on something you left out, the cache returns answers for a different situation.
- **A state that is too large.** The table no longer fits.
- **Amounts, not item counts.** The running time grows with the value of the amount, so a huge amount is slow even with three coins.
- **An unbounded cache in a service** grows until memory runs out.
- **Deep recursion** can overflow before it saves any time.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Top down with a cache | Follows the recursion, computes only what is reached | Recursion depth |
| Bottom up table | No recursion, easy to shrink | You must find the order |
| Keep only the last rows | Far less memory | The chosen items are harder to recover |
| Greedy | Simple and fast | Right only when you can prove it |

## Interview questions

### How do you know a problem needs dynamic programming? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Write the brute force recursion first. If the same arguments appear many times and the answer to the whole is built from answers to parts, cache them. Then say what the state is and count states times choices.

**Follow-ups**

- What if the subproblems never repeat?
- How large is your table?

**Red flags**

- Reciting a memorised solution
- No statement of the state

</details>

### Greedy or dynamic programming for giving change? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Greedy takes the biggest coin and works for some coin sets, but not for every one: 6 from 1, 3 and 4 gives three coins where two are enough. Unless the coin set is known to be safe, use the table.

**Follow-ups**

- How would you test a greedy idea?
- What does the table cost?

**Red flags**

- Saying greedy always works
- No counterexample

</details>

### How would you also return which items were chosen? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Store the choice that produced each best value, then walk back from the final state. It costs one extra entry per state, and it stops you throwing away old rows.

**Follow-ups**

- What if two choices tie?
- How do you save memory and still recover the items?

**Red flags**

- Recomputing everything for each step
- Storing a full list in every cell without saying the cost

</details>

## Practise

**Exercise.** Add `which(coins, amount)` to `coins.mjs`: keep the last coin used for each amount and walk back from the end.

**Expected result.** `which([1, 3, 4], 6)` gives `[3, 3]` and `which([1, 3, 4], 0)` gives `[]`.
