---
title: "Bits and numbers: one pass with XOR, and where 32 bits end"
description: "Pairs cancel under XOR, so one number replaces a table. Predict, trace and write it, then see where bit operators cut large numbers."
order: 33
checked: 2026-12-31
lesson: bit-tricks
sources:
  - name: "MDN: bitwise XOR"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Bitwise_XOR
  - name: "MDN: left shift"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Left_shift
  - name: "MDN: operator precedence"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Operator_precedence
  - name: "MDN: Number.MAX_SAFE_INTEGER"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/MAX_SAFE_INTEGER
  - name: "MDN: BigInt"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/BigInt
  - name: "MDN: Math.clz32"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Math/clz32
  - name: "MDN: Math.random"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Math/random
related:
  - dsa/maps-and-sets
  - dsa/bloom-filter
  - dsa/reservoir-sampling
---

## In brief

A warehouse scanned every pallet on the way in and again on the way out. At closing time a script looked for the pallet with only one scan, by asking for each scan whether the same id appeared anywhere else. It was instant on a quiet day and ran for minutes after a busy week. The warehouse is made up.

```js
function onlyOnce(ids) {
  return ids.find((id) => ids.indexOf(id) === ids.lastIndexOf(id));
}
```

It gives the right id. Each question reads the list again from one end or the other, so ten times the scans is about a hundred times the work.

## How it works

A number is stored in bits, and the bit operators work on each place on its own. XOR, written `^`, gives 1 where the two bits differ. So `a ^ a` is 0, `a ^ 0` is `a`, and the order of a long chain of XORs does not matter. Fold every scan into one value and each pair cancels, wherever its two halves are in the list. What is left is the id with no pair.

### Predict

This version uses `|` in place of `^`. The scans are 5, 3 and 5. Does it return 3, 7 or 13?

```js
function onlyOnce(ids) {
  let held = 0;
  for (const id of ids) {
    held |= id;
  }
  return held;
}
```

<div class="lesson-step" data-step="predict"></div>

<details>
<summary>Answer</summary>

It returns 7. 5 is 101 and 3 is 011, so OR gives 111. OR only ever turns bits on. XOR turns a bit on the first time and off the second, so a pair leaves nothing behind.

</details>

### Trace it

The scans are 5, 3, 5, 9 and 3. For each step, say which id is scanned and what value is held afterwards.

<div class="lesson-step" data-step="trace"></div>

<details>
<summary>The whole table</summary>

| Step | Id scanned | Value held |
|---|---|---|
| 1 | 5 | 5 |
| 2 | 3 | 6 |
| 3 | 5 | 3 |
| 4 | 9 | 10 |
| 5 | 3 | 9 |

</details>

### Read a solution

```js
function onlyOnce(ids) {
  let held = 0;
  for (const id of ids) {
    held ^= id;
  }
  return held;
}
```

### Put it in order

<div class="lesson-step" data-step="order"></div>

The lines are those of the solution above, mixed with two that look right and are not.

<div class="lesson-static">

```text
return held;
for (const id of ids) {
let held = ids[0];
held ^= id;
function onlyOnce(ids) {
}
held |= id;
let held = 0;
}
```

</div>

### Why it works

Think of one bit place at a time. XOR over a list leaves a 1 there when an odd number of the values have a 1 there. Both halves of a pair have the same bits, so together they add an even number to every place. Only the single id can make a place odd, so the places left on are exactly its bits.

### Mistakes that look right

| The change | Call | Should give | Gives |
|---|---|---|---|
| Starts from the first id | `onlyOnce([5,3,5])` | `3` | `6` |
| OR in place of XOR | `onlyOnce([5,3,5])` | `3` | `7` |
| AND in place of XOR | `onlyOnce([5,3,5])` | `3` | `0` |
| Adds the ids | `onlyOnce([5,3,5])` | `3` | `13` |
| Returns inside the loop | `onlyOnce([5,3,5])` | `3` | `5` |

### What it costs

One read of each scan, and one number of memory however many scans there are.

The unpaired pallet is scanned last here. The numbers count how many times a scan was read from the list, which holds one more scan than the row names.

| Scans | One pass | Asking for every scan |
|---|---|---|
| 1,000 | 1,001 | 504,003 |
| 2,000 | 2,001 | 2,008,003 |
| 4,000 | 4,001 | 8,016,003 |

## Where it breaks in production

- **Bit operators keep 32 bits.** `^`, `|`, `&` and the shifts turn a number into a 32 bit integer first. A shift also uses its count modulo 32. So in a role stored as bits, permission 32 is read as permission 0.

  ```js
  const can = (role, permission) => (role & (1 << permission)) !== 0;
  console.log(can(1, 32)); // true: this role holds only permission 0
  console.log(2147483648 | 0); // -2147483648
  console.log(4294967301 ^ 0); // 5
  console.log((2147483648 + 2147483650) >> 1); // 1, so not a safe way to halve
  ```

- **A comparison binds tighter than `&`.** `role & 4 !== 0` means `role & (4 !== 0)`, which tests the lowest bit. Write the brackets.

  ```js
  console.log(5 & 4 !== 0); // 1
  console.log(1 & 4 !== 0); // 1, although this role does not hold 4
  console.log((1 & 4) !== 0); // false
  ```

- **Numbers stop being exact.** Above 2^53 - 1, some integers cannot be held, and nothing warns you. Send large ids as text.

  ```js
  console.log(JSON.parse('{"id":9007199254740993}').id); // 9007199254740992
  ```

- **The promise is not yours.** XOR gives an answer for any list. With two pallets still inside, 5 and 9, it returns 12, which may be the id of a pallet that left hours ago. Counting how often the answer appears catches this case. It does not catch every broken list. A pallet read twice on the way in and never scanned out cancels itself, both under XOR and in a set that adds and deletes. When the data is not guaranteed, keep the in scans and the out scans apart, and report every id that does not have one of each.

## Trade-offs

| Way | Memory | Good for |
|---|---|---|
| XOR everything | One number | Data that is sure to have this shape |
| A set: add on the first scan, delete on the second | The ids still open | Data with no scan read twice, naming all that is left |
| A map of counts, in and out apart | One entry for each id | Real data with repeats and misses |
| Sort, then walk in pairs | A sorted copy | Data that is already sorted |

### If the question changes

| If you are asked for | Change | Call | Gives |
|---|---|---|---|
| Ids too large for 32 bits | Hold a BigInt, and fold `BigInt(id)` | `onlyOnce([4294967301,7,7])` | `4294967301` |
| The one number missing from 0 to n | Start from the length, and fold each position with its value | `onlyOnce([3,0,4,1])` | `2` |

### When to use something else

- A scan can be missed or read twice: count the in scans and the out scans of each id.
- A few yes or no settings that will grow: names in a list or a set are easier to read than bits.
- Millions of yes or no answers about small whole numbers: a bit set in a typed array is worth it.
- Anything about security: an attacker can choose changes that cancel under XOR, and `Math.random` is not safe for secrets.

## Interview questions

### Why does XOR find the value that has no pair? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A value XOR itself is 0, a value XOR 0 is itself, and the order does not matter. So the pairs can be read as if they stood together, each pair becomes 0, and the single value is left. It holds only while every other value appears an even number of times.

**Follow-ups**

- What if one id appears three times and the rest twice?
- Does it work for negative numbers?

**Red flags**

- Says the list has to be sorted first.
- Cannot say what happens when the promise is broken.

</details>

### A check reads `role & EDIT !== 0`. What does it do? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** `!==` binds tighter than `&`, so it is `role & (EDIT !== 0)`, which is `role & 1`. Anyone who holds the lowest permission passes, and an editor without it fails. I write `(role & EDIT) !== 0`, keep the check in one function, and test a role that holds a different permission.

**Follow-ups**

- Which test would have caught it?
- What would a type checker say?

**Red flags**

- Reads it left to right.
- Fixes this line and not the others like it.

</details>

### Your ids are 64 bit integers from a database. What can go wrong in JavaScript? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A number holds every integer exactly only up to 2^53 - 1, so a larger id may be rounded as soon as it is read, and `JSON.parse` does it silently. Bit operators are worse, since they keep 32 bits. I send the id as text, and use BigInt where I need arithmetic or bit operations, converting back to text before JSON.

**Follow-ups**

- Two users report seeing each other's record. Why might that be?
- What does `JSON.stringify` do with a BigInt?

**Red flags**

- Turns the id into a number to compare it.
- Says a double holds 64 bit integers.

</details>

### Permissions are bits in one number and you have 30 of them. What do you do? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Move before the thirty third, because the failure is silent: a new permission reads as an old one. I put reading and writing behind one module, choose a form that can grow, such as a list of words, a BigInt kept as text or plain names, and give each permission a position that is never reused. Then I migrate stored roles and find every other reader, including other services and reports.

**Follow-ups**

- A removed permission: can its bit be used again?
- How do old tokens that carry the number expire?

**Red flags**

- Adds permissions until something looks wrong.
- Changes the format in one service only.

</details>

## Practise

**Exercise.** Write `onlyOnce(ids)`: every id appears twice except one, which appears once. Return it. The last test is a day of 200,001 scans.

Then write `twoOnce(ids)`: two ids appear once and the rest twice. Return the two, smaller first, without keeping a table.

<div class="lesson-step" data-step="write"></div>

<div class="lesson-step" data-step="twist"></div>

**Expected result.** Every test passes in both boxes.

The same ideas, a few bits standing for yes and no answers and knowing how far a number reaches, sit behind permission flags, feature switches, id formats, hashing and checksums.

### Further problems

Five more, mostly on the same ideas, from a first interview to a staff one. Open one and write it in your browser.

<div class="lesson-step" data-step="ladder"></div>

<div class="lesson-static">

#### Is it a power of two (junior)

Return true when n is 1, 2, 4, 8 and so on. n is a whole number from minus one billion to one billion.

<details>
<summary>One solution</summary>

```js
function isPowerOfTwo(n) {
  return n > 0 && (n & (n - 1)) === 0;
}
```

</details>

#### List the permissions that are on (mid)

A role stores its permissions as bits in a list of 32 bit words: permission 0 is the lowest bit of words[0], and permission 32 is the lowest bit of words[1]. Return the numbers of the permissions that are on, smallest first.

<details>
<summary>One solution</summary>

```js
function permissionsOn(words) {
  const on = [];
  words.forEach((word, i) => {
    for (let left = word | 0; left !== 0; left &= left - 1) {
      // Math.clz32 counts the zeros above the highest bit, so this is the place of the one bit kept.
      on.push(i * 32 + 31 - Math.clz32(left & -left));
    }
  });
  return on;
}
```

</details>

#### Take a 64 bit id apart (senior)

An id arrives as text holding a 64 bit number. Its lowest 12 bits are a counter, the next 10 bits name a worker, and the rest is a time. Return [time, worker, counter] as numbers. The id can be far above what a number holds exactly.

<details>
<summary>One solution</summary>

```js
function unpackId(text) {
  const id = BigInt(text);
  return [id >> 22n, (id >> 12n) & 1023n, id & 4095n].map(Number);
}
```

</details>

#### Shuffle so every order is as likely (senior)

Return a shuffled copy of items. rolls holds one random number from 0 up to but not including 1 for each step: with i going from the last position down to 1, take the next roll, choose a position from 0 to i with it, and swap that item with the one at i. Do not change items.

<details>
<summary>One solution</summary>

```js
function shuffle(items, rolls) {
  const out = [...items];
  for (let i = out.length - 1, used = 0; i > 0; i -= 1, used += 1) {
    const j = Math.floor(rolls[used] * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
```

</details>

#### One id once, every other id three times (staff)

Every id appears three times, except one that appears once. Return that one without keeping a table. Ids are whole numbers from 1 to 1,000,000.

<details>
<summary>One solution</summary>

```js
function onceAmongThrees(ids) {
  let found = 0;
  for (let bit = 0; bit < 32; bit += 1) {
    let count = 0;
    for (const id of ids) count += (id >>> bit) & 1;
    // Ids seen three times add a multiple of three. A remainder comes from the single one.
    if (count % 3 !== 0) found |= 1 << bit;
  }
  return found;
}
```

</details>

</div>
