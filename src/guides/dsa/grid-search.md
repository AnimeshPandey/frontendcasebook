---
title: "Grid search: the fewest steps across a floor"
description: "Explore in rings so the first arrival is the shortest. Predict, trace, put the lines in order, then write the search in your browser."
order: 21
checked: 2026-12-29
lesson: grid-search
sources:
  - name: "NIST Dictionary of Algorithms: breadth-first search"
    url: https://xlinux.nist.gov/dads/HTML/breadthfirst.html
  - name: "MDN: Map"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Map
  - name: "MDN: call stack"
    url: https://developer.mozilla.org/en-US/docs/Glossary/Call_stack
related:
  - coding/graph-search
  - dsa/dependency-order
  - dsa/backtracking
---

## In brief

A warehouse screen showed the shortest walk from the packing desk to a shelf. It tried every walk and kept the best. On the small test floor it was instant. On the real floor plan it never finished.

```js
function fewestSteps(grid) {
  const seen = new Set();
  const walk = (r, c) => {
    if (grid[r]?.[c] !== '.' || seen.has(`${r},${c}`)) return Infinity;
    if (r === grid.length - 1 && c === grid[0].length - 1) return 0;
    seen.add(`${r},${c}`);
    const best = 1 + Math.min(walk(r + 1, c), walk(r, c + 1), walk(r - 1, c), walk(r, c - 1));
    seen.delete(`${r},${c}`);
    return best;
  };
  const steps = walk(0, 0);
  return steps === Infinity ? -1 : steps;
}
```

There is no need to compare whole walks. Visit every cell one step away, then every cell two steps away, and so on. The first time you reach a cell, you got there by a shortest way.

## How it works

This is breadth-first search. A queue holds the cells found and not yet looked at, oldest first. Take one, add each open neighbour you have not seen, and record that it is one step further. Mark a cell as seen when you add it to the queue, not when you take it out, or the same cell is queued many times.

### Predict

This version stops at the first way it finds. It tries down, then up, then right, then left. On an open floor of three rows and three columns, does it return `4`, `6` or `8`?

```js
function fewestSteps(grid) {
  const seen = new Set();
  const walk = (r, c, taken) => {
    if (grid[r]?.[c] !== '.' || seen.has(`${r},${c}`)) return -1;
    if (r === grid.length - 1 && c === grid[0].length - 1) return taken;
    seen.add(`${r},${c}`);
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const found = walk(r + dr, c + dc, taken + 1);
      if (found >= 0) return found;
    }
    return -1;
  };
  return walk(0, 0, 0);
}
```

<div class="lesson-step" data-step="predict"></div>

<details>
<summary>Answer</summary>

It returns 8. It goes down twice, right once, then climbs the middle column before it gets to the last one. It found a way, not the shortest, which is 4 steps.

</details>

### Trace it

The floor has three rows and three columns with a wall in the middle. The search tries down, right, up, then left. After each cell is taken from the queue, how far is it and how many cells are waiting?

<div class="lesson-step" data-step="trace"></div>

<details>
<summary>The whole table</summary>

| Cell taken | Steps from the start | Cells waiting after it |
|---|---|---|
| row 1, column 1 | 0 | 2 |
| row 2, column 1 | 1 | 2 |
| row 1, column 2 | 1 | 2 |
| row 3, column 1 | 2 | 2 |
| row 1, column 3 | 2 | 2 |
| row 3, column 2 | 3 | 2 |
| row 2, column 3 | 3 | 1 |
| row 3, column 3 | 4 | 0 |

</details>

### Read a solution

```js
function fewestSteps(grid) {
  const height = grid.length;
  const width = grid[0].length;
  if (grid[0][0] === '#') return -1;
  // The steps to each cell found. A cell in here is never queued again.
  const steps = new Map([[0, 0]]);
  const queue = [0];
  // The head index takes the oldest cell without moving the rest.
  for (let head = 0; head < queue.length; head += 1) {
    const cell = queue[head];
    const row = Math.floor(cell / width);
    const col = cell % width;
    if (cell === height * width - 1) return steps.get(cell);
    for (const [dr, dc] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      const r = row + dr;
      const c = col + dc;
      const next = r * width + c;
      // Off the floor, a wall, or already found.
      if (grid[r]?.[c] !== '.' || steps.has(next)) continue;
      steps.set(next, steps.get(cell) + 1);
      queue.push(next);
    }
  }
  return -1;
}
```

### Put it in order

<div class="lesson-step" data-step="order"></div>

The lines are those of the solution above, mixed with two that look right and are not.

<div class="lesson-static">

```text
if (grid[0][0] === '#') return -1;
if (cell === height * width - 1) return steps.get(cell);
queue.push(next);
function fewestSteps(grid) {
const cell = queue[head];
const next = r * width + c;
}
const steps = new Map([[0, 0]]);
for (const [dr, dc] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
}
const height = grid.length;
const row = Math.floor(cell / width);
if (grid[r]?.[c] !== '.' || steps.has(next)) continue;
const cell = queue.pop();
const queue = [0];
const r = row + dr;
}
const width = grid[0].length;
const col = cell % width;
steps.set(next, steps.get(cell) + 1);
steps.set(next, steps.size);
for (let head = 0; head < queue.length; head += 1) {
const c = col + dc;
return -1;
```

</div>

## Where it breaks in production

- **Deep recursion.** A depth-first walk of a large grid can overflow the call stack. A queue in an array cannot.
- **Text keys for cells.** A number, `row * width + column`, is cheaper than building a string for every look.
- **Steps that are not equal.** If a ramp costs more than a corridor, breadth-first search gives the wrong answer. Use [Dijkstra](/guides/dsa/shortest-path/).
- **Edges of the grid.** Check the row and the column before numbering a neighbour, or the end of one row joins the start of the next.

## Trade-offs

| Way | Gives the shortest | Use when |
|---|---|---|
| Depth-first | No | Is there any way, or what is connected |
| Breadth-first | Yes, when every step costs the same | Fewest moves |
| Dijkstra | Yes, with costs that are not negative | Steps cost different amounts |

## Interview questions

### Find the fewest moves through a grid with walls. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Breadth-first search from the start, with a queue and a record of the steps to each cell. Mark cells when queued. The first time the goal is taken is the answer, and an empty queue means there is no way.

**Follow-ups**

- Return the path, not only its length.
- Several starting cells.

**Red flags**

- Uses depth-first and takes the first path.
- Marks cells as seen only when taken out.

</details>

### Several servers start with a new file. When does every server have it? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Put every server that has it in the queue at step zero and run one search. The answer is the largest step recorded, or never if some cell was not reached.

**Follow-ups**

- Why not one search from each?
- Links have different speeds.

**Red flags**

- Runs a search per source.

</details>

### When would you search from both ends? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** When the graph branches a lot and both the start and the goal are known. Each side only reaches half the depth, which visits far fewer nodes. It needs care about when the two meet.

**Follow-ups**

- Why does half the depth help so much?
- The graph is directed.

**Red flags**

- Says it halves the work with no reason.

</details>

## Practise

**Exercise.** Write `fewestSteps(grid)`. The last test is an open floor of 40 by 40, so trying every walk runs out of time.

Then write `minutesToReachAll(grid)`: how long an update takes to spread from every `'u'` to every open cell.

<div class="lesson-step" data-step="write"></div>

<div class="lesson-step" data-step="twist"></div>

**Expected result.** Every test passes in both boxes.

**A second problem.** Come back on another day and solve this before you reread anything above. The job is new and the pattern is not.

<div class="lesson-step" data-step="again"></div>

<div class="lesson-static">

`largestArea(grid)`. grid is a list of strings in which # is a damaged square and . is a sound one. Damaged squares that touch up, down, left or right form one patch. Return the number of squares in the largest patch, or 0 if nothing is damaged. The grid can be 500 by 500, with every square damaged.

</div>

The same search finds the fewest clicks between pages, the hops between accounts, and the reach of a change through a graph.
