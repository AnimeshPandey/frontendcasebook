---
title: "Stacks: remember what is still open"
description: "Match brackets, keep undo history and walk deep structures. Predict, trace, order the lines, then write it and run it in your browser."
order: 7
checked: 2026-12-29
lesson: stacks
sources:
  - name: "MDN: Array.prototype.pop"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/pop
  - name: "MDN: too much recursion"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Errors/Too_much_recursion
related:
  - coding/monotonic-stack
  - coding/trees-and-recursion
  - dsa/which-pattern
---

## In brief

A template editor underlines the first bracket that does not match, as you type. It removed matching pairs again and again until nothing changed. On a large generated template each key press froze the editor. The story is made up.

```js
function unbalanced(text) {
  const left = [...text].map((char, at) => ({ char, at })).filter((b) => '()[]{}'.includes(b.char));
  for (let i = 1; i < left.length; i += 1) {
    const kind = ')]}'.indexOf(left[i].char);
    if (kind >= 0 && left[i - 1].char === '([{'[kind]) {
      left.splice(i - 1, 2);
      i = 0;
    }
  }
  const closer = left.find((b) => ')]}'.includes(b.char));
  return closer?.at ?? left[0]?.at ?? -1;
}
```

The answer is right. After each pair it removes, it starts again from the beginning, so deep nesting costs the length times the number of pairs.

The next closing bracket can only match the newest open one. Keep the open ones on a stack, where the newest is always on top, and one pass is enough.

## How it works

A stack gives back the last thing put in. In JavaScript an array is one: `push` adds to the end and `pop` takes it off again.

### Predict

This version only counts how many brackets are open. What does `unbalanced('([)]')` return: `-1`, `2` or `3`?

```js
function unbalanced(text) {
  let depth = 0;
  for (let at = 0; at < text.length; at += 1) {
    if ('([{'.includes(text[at])) depth += 1;
    if (')]}'.includes(text[at])) depth -= 1;
    if (depth < 0) return at;
  }
  return depth === 0 ? -1 : 0;
}
```

<div class="lesson-step" data-step="predict"></div>

<details>
<summary>Answer</summary>

It returns `-1`. Two brackets open and two close, so the count ends at zero and it reports no problem. A count knows how many are open and not which one is newest. The right answer is 2.

</details>

### Trace it

The text is `{[()()]`, with positions from 0. After each character, how many brackets are open, and at which position is the newest open one?

<div class="lesson-step" data-step="trace"></div>

<details>
<summary>The whole table</summary>

| Next character | Brackets open | Newest open one at |
|---|---|---|
| `{` | 1 | 0 |
| `[` | 2 | 1 |
| `(` | 3 | 2 |
| `)` | 2 | 1 |
| `(` | 3 | 4 |
| `)` | 2 | 1 |
| `]` | 1 | 0 |

The brace at position 0 was never closed, so the answer is 0.

</details>

### Read a solution

```js
function unbalanced(text) {
  // Keep the positions of the brackets still open.
  const open = [];
  for (let at = 0; at < text.length; at += 1) {
    const char = text[at];
    // An opening bracket goes on top.
    if ('([{'.includes(char)) open.push(at);
    // A closing bracket must match the top one.
    const kind = ')]}'.indexOf(char);
    if (kind >= 0 && text[open.pop()] !== '([{'[kind]) return at;
  }
  // Anything left was never closed.
  return open[0] ?? -1;
}
```

With nothing open, `pop` returns `undefined`, the comparison fails and the extra closing bracket is reported. No separate check is needed.

### Put it in order

<div class="lesson-step" data-step="order"></div>

The lines are those of the solution above, mixed with two that look right and are not.

<div class="lesson-static">

```text
const char = text[at];
if (kind >= 0 && open.pop() !== '([{'[kind]) return at;
const kind = ')]}'.indexOf(char);
function unbalanced(text) {
}
for (let at = 0; at < text.length; at += 1) {
}
if ('([{'.includes(char)) open.push(at);
return open.pop() ?? -1;
if (kind >= 0 && text[open.pop()] !== '([{'[kind]) return at;
const open = [];
return open[0] ?? -1;
```

</div>

### Why it works

A closing bracket has to match the latest opening bracket that is still waiting. The top of the stack is that bracket, because the latest one in is the first one out.

The stack holds positions, not characters, so every failure can be reported at a place. At the end, whatever is left was never closed, and the bottom of the stack is the earliest of them.

### Mistakes that look right

| The change | Call | Should give | Gives |
|---|---|---|---|
| Checks only that something was open | `unbalanced("([)]")` | `2` | `-1` |
| Forgets what is left at the end | `unbalanced("((")` | `0` | `-1` |
| Reports the innermost bracket left open | `unbalanced("((")` | `0` | `1` |
| Adds to the front, so it behaves as a queue | `unbalanced("([])")` | `-1` | `2` |

### What it costs

Each character is read once, and each bracket is pushed and popped at most once. The memory is one entry for each bracket still open.

The counts come from brackets nested as deep as they can go. Each number is how many times a bracket was looked at. The slow version removes matched pairs and starts again from the beginning.

| Brackets | Stack | Remove pairs and restart |
|---|---|---|
| 1,000 | 1,000 | 125,250 |
| 2,000 | 2,000 | 500,500 |
| 4,000 | 4,000 | 2,001,000 |

## Where it breaks in production

- **Brackets inside strings and comments.** `"("` is not an open bracket. A real editor matches tokens, after reading strings and comments.
- **Recursion that goes too deep.** A recursive walk keeps its stack in the engine, and very deep input ends it with a stack error. A stack of your own is limited by memory.
- **History with no limit.** Undo that keeps every state grows for as long as the tab is open. Keep a limit, or keep the changes and not the whole state.
- **Two people undoing.** In a shared editor, undoing the last change may undo somebody else's. Undo your own changes, which is harder.

## Trade-offs

| Way | Cost | Memory | Use when |
|---|---|---|---|
| Remove pairs until nothing changes | Grows with the square | A copy | Never for large input |
| A count of open brackets | One pass | One number | There is only one kind of bracket |
| A stack | One pass | One entry per open bracket | Several kinds, or you need to know which |
| Recursion | One pass | The engine's stack | The depth is small and known |

For undo, keeping whole states is simple and costs memory. Keeping each change with its reverse costs less memory and more care.

### If the question changes

| If you are asked for | Change | Call | Gives |
|---|---|---|---|
| How deeply the text nests | Keep the largest size the stack reaches | `unbalanced("(a[b]{c})")` | `2` |
| Angle brackets too | Add the pair to all three lists | `unbalanced("(<)>")` | `2` |

With one kind of bracket you do not need a stack: a counter that must never go below zero and must end at zero is enough.

### When to use something else

- The text is a real language: brackets inside strings and comments must be ignored, so tokenise first or use its parser.
- You need the value of an expression with precedence: that takes two stacks, or a parser.
- Input arrives from a stranger and may nest very deeply: set a limit and reject early.

## Interview questions

### Are these brackets balanced? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** I push each opening bracket. For a closing one I pop and check that it matches, failing if it does not or the stack is empty. At the end the stack must be empty. One pass, and memory up to the depth.

**Follow-ups**

- How would you report where it went wrong?
- With only one kind of bracket, can you drop the stack?

**Red flags**

- Counts each kind separately and calls that balanced.
- Forgets the check at the end.

</details>

### Design undo and redo. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Two stacks. Doing something pushes onto done and clears the redo stack. Undo moves the top of done to redo, redo moves it back. I decide what an entry is, usually a change and how to reverse it, group key presses into words and cap the size.

**Follow-ups**

- What happens to redo after a new change?
- How do you undo a change that was saved to the server?

**Red flags**

- Stores a full copy of a large document for every key press without noticing.

</details>

### A recursive tree walk crashes on one customer's data. What do you do? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Confirm it is depth and not a cycle: look at the data and the error. A cycle needs a set of visited nodes. Real depth needs the walk rewritten with an explicit stack. I also ask whether such depth is valid, and limit it where data comes in.

**Follow-ups**

- How do you keep the output order the same as the recursive walk?
- Where would you put the depth limit?

**Red flags**

- Raises the engine's stack size and moves on.

</details>

### An editor must show the matching bracket as the cursor moves through a large file. What do you keep? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Scanning from the start on each move is too slow. One pass with a stack pairs every bracket, and I store the partner of each position, so a lookup is immediate. An edit can change any pair that closes at or after it, including one that opened before it, so for a large file I would keep the stack at intervals, say at the start of each block of lines, and rescan only from the block that changed until the saved stack matches again. Brackets in strings and comments come from the tokeniser, not from this pass.

**Follow-ups**

- An edit opens a block comment. How far does the rescan go?
- What do you show for a bracket with no partner?

**Red flags**

- Rescans the whole file on each key press.
- Counts brackets without regard to kind.

</details>

### A service receives nested documents from customers, and one of them crashed a worker. How do you make parsing safe? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A recursive parser uses a frame for each level, so depth chosen by the sender can use up the call stack. I would set a maximum depth and a maximum size, check both while reading, and refuse with an error the customer can act on. Where real documents are deep, I would replace recursion with a stack of my own on the heap, where the depth limit is mine to check and is not tied to the call stack. Then I would look for the same assumption downstream, in validation, serialising and logging, since each walks the same tree. The limit belongs in the contract, not only in the code.

**Follow-ups**

- How do you choose the depth limit without breaking a customer?
- The parser is a library you do not control. What now?

**Red flags**

- Raises the stack size and moves on.
- Catches the error and retries the same document.

</details>

## Practise

**Exercise.** Write `unbalanced` and run the tests. The last one nests 100,000 brackets, so removing pairs from the start runs out of time.

Then write `replay(actions)`. Each action is a word to type, `'undo'` or `'redo'`. Return the words on screen at the end. A new word after an undo throws away what could be redone.

<div class="lesson-step" data-step="write"></div>

<div class="lesson-step" data-step="twist"></div>

**Expected result.** All six tests pass in the first box and all five in the second.

**A second problem.** Come back on another day and solve this before you reread anything above. The job is new and the pattern is not.

<div class="lesson-step" data-step="again"></div>

<div class="lesson-static">

`tidy(path)`. path is a file path that starts with /. Its parts are separated by one or more slashes. A part of . means stay here, and a part of .. means go up one folder, which at the root does nothing. Return the shortest path to the same place, starting with / and with no slash at the end unless the path is just /. There can be 200,000 parts.

</div>

The same shape checks brackets and tags, keeps undo history and walks a deep tree without recursion.

### Further problems

Five more on the same pattern, from a first interview to a staff one. Open one and write it in your browser.

<div class="lesson-step" data-step="ladder"></div>

<div class="lesson-static">

#### Neighbours that cancel (junior)

keys lists toggle keys as they were pressed. Two presses of the same key next to each other cancel out, and removing them may bring two more equal presses together. Return the presses that are left, in order.

<details>
<summary>One solution</summary>

```js
function left(keys) {
  const kept = [];
  for (const key of keys) {
    if (kept.length && kept[kept.length - 1] === key) kept.pop();
    else kept.push(key);
  }
  return kept;
}
```

</details>

#### Expand a repeated pattern (mid)

A short form writes 3[ab] for ababab, and groups can sit inside groups, as in 2[a3[b]]. The input is well formed: every number is followed by a group, and the other characters are letters. Return the long form.

<details>
<summary>One solution</summary>

```js
function expand(short) {
  const waiting = [];
  let built = '';
  let count = 0;
  for (const char of short) {
    if (char >= '0' && char <= '9') count = count * 10 + Number(char);
    else if (char === '[') {
      waiting.push([built, count]);
      built = '';
      count = 0;
    } else if (char === ']') {
      const [before, times] = waiting.pop();
      built = before + built.repeat(times);
    } else built += char;
  }
  return built;
}
```

</details>

#### What is left after the collisions (mid)

Packets share one lane. Each number is a packet: its size is the number without its sign, positive moves right and negative moves left, and all move at the same speed. Packets are listed from left to right, and none is zero. When two meet, the smaller is destroyed, and equal ones destroy each other. Return what is left, in order.

<details>
<summary>One solution</summary>

```js
function survivors(packets) {
  const out = [];
  for (const packet of packets) {
    let alive = true;
    while (alive && packet < 0 && out.length && out[out.length - 1] > 0) {
      const ahead = out[out.length - 1];
      if (ahead <= -packet) out.pop();
      alive = ahead < -packet;
    }
    if (alive) out.push(packet);
  }
  return out;
}
```

</details>

#### Work out a price formula (senior)

A rules screen lets people type formulas with whole numbers, "+", "-", "*" and round brackets, such as "2*(3+4)-1". The input is well formed, has no spaces and has no sign before a number or a bracket. Return its value, with "*" done before "+" and "-". Do not use eval or Function.

<details>
<summary>One solution</summary>

```js
function valueOf(formula) {
  const rank = { '+': 1, '-': 1, '*': 2 };
  const values = [];
  const waiting = [];
  const apply = () => {
    const sign = waiting.pop();
    const right = values.pop();
    const left = values.pop();
    values.push(sign === '+' ? left + right : sign === '-' ? left - right : left * right);
  };
  for (const part of formula.match(/\d+|[-+*()]/g)) {
    if (part === '(') waiting.push(part);
    else if (part === ')') {
      while (waiting.at(-1) !== '(') apply();
      waiting.pop();
    } else if (part in rank) {
      while (rank[waiting.at(-1)] >= rank[part]) apply();
      waiting.push(part);
    } else values.push(Number(part));
  }
  while (waiting.length) apply();
  return values[0];
}
```

</details>

#### Where the time really went (staff)

events is a trace from one thread: { name, type, at }, where type is "start" or "end" and at never goes down. Calls nest properly. The self time of a function is its time running, less the time spent in the calls it made. Return an object from name to total self time. A function may call itself.

<details>
<summary>One solution</summary>

```js
function selfTime(events) {
  const totals = new Map();
  const stack = [];
  let last = 0;
  for (const { name, type, at } of events) {
    const running = stack.at(-1);
    if (running !== undefined) totals.set(running, totals.get(running) + at - last);
    if (type === 'start') {
      stack.push(name);
      if (!totals.has(name)) totals.set(name, 0);
    } else stack.pop();
    last = at;
  }
  return Object.fromEntries(totals);
}
```

</details>

</div>
