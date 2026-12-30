---
title: "Grid search: the fewest steps across a floor"
description: "Explore in rings so the first arrival is the shortest. Predict, trace, put the lines in order, then write the search in your browser."
order: 21
checked: 2026-12-30
lesson: grid-search
sources:
  - name: "NIST Dictionary of Algorithms: breadth-first search"
    url: https://xlinux.nist.gov/dads/HTML/breadthfirst.html
  - name: "MDN: Map"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Map
  - name: "MDN: call stack"
    url: https://developer.mozilla.org/en-US/docs/Glossary/Call_stack
  - name: "MDN: typed arrays"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Typed_arrays
  - name: "NetworkX: A star and its estimate"
    url: https://networkx.org/documentation/stable/reference/algorithms/generated/networkx.algorithms.shortest_paths.astar.astar_path.html
related:
  - coding/graph-search
  - dsa/dependency-order
  - dsa/backtracking
---

## In brief

A warehouse screen showed the shortest walk from the packing desk to a shelf. It tried every walk and kept the best. On the small test floor it was instant. On the real floor plan it never finished. The story is made up.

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

### Why it works

The queue hands out cells in order of distance: the start, then everything one move away, then two. So the first time a cell is seen is by a shortest route.

A cell is marked as it goes into the queue, so it goes in once.

### Mistakes that look right

| The change | Call | Should give | Gives |
|---|---|---|---|
| Does not check the first cell | `fewestSteps(["#.",".."])` | `-1` | `2` |
| Numbers cells with the height, not the width | `fewestSteps(["....","...."])` | `4` | `-1` |
| Refuses walls, and nothing else | `fewestSteps([".#","#."])` | `-1` | runs until stopped |
| Counts cells handled, not moves | `fewestSteps(["...","...","..."])` | `4` | `7` |

The third walks off the map, where every cell is something other than a wall, until something stops it.

### What it costs

Each cell is handled once and looks at four neighbours, so time and memory grow with the number of cells.

The counts use open square floors. Each number is how many times the record of seen cells was read or written.

| Side of the floor | Breadth first | Try every path |
|---|---|---|
| 3 | 40 | 187 |
| 4 | 78 | 5,501 |
| 5 | 128 | 428,059 |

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

### If the question changes

| If you are asked for | Change | Call | Gives |
|---|---|---|---|
| Diagonal moves count | Add four more directions | `fewestSteps(["...","...","..."])` | `2` |
| How far away is the farthest cell | No goal: return the largest distance | `fewestSteps(["...","##.","..."])` | `6` |
| How many cells can be reached | No goal: return how many were seen, and 0 from a wall | `fewestSteps([".#.","##.","..."])` | `1` |

With diagonals, decide whether a move may slip between two walls that touch at a corner.

### When to use something else

- Moves have different costs: Dijkstra's algorithm.
- A very large map with one goal: A*, which tries first the cells with the smallest moves so far plus estimated moves left.
- Many starts and one goal on a fixed map: search once, outwards from the goal.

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

### The map is 10,000 cells on each side, and the search is slow and runs out of memory. What do you change? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** That is 100 million cells, and a map entry for each costs far more than the number in it. I keep one bit for each cell to say it was seen, about 12.5 MB, and only the current ring of cells and the next, counting rings for the distance. If the route itself is needed, two bits a cell can hold the direction each was entered from. Then I cut the cells visited: search from both ends, or A* with the row plus column distance, which never overstates and never drops by more than one in a move. It runs off the main thread.

**Follow-ups**

- How do you read the route back from the directions?
- What must the estimate promise for the answer to stay shortest?

**Red flags**

- Switches to recursion.
- Stores the whole path with every queued cell.

</details>

### One service has failed. From your dependency data, how do you say what it can affect and how far away each thing is? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** I turn the edges round, so that they go from a service to those that depend on it, and search breadth first from the failed one. The ring a service is found in is its distance, and the seen set stops loops. Then I am honest about the data: traces miss rare calls, and not every dependency is hard. A caller with a cache or a fallback may be fine. I mark edges as required or optional, keep the graph built in advance so it answers during an outage, and check it against past incidents.

**Follow-ups**

- Where does the graph come from, and how stale can it be?
- How would you show this to someone on call?

**Red flags**

- Follows the edges from caller to callee.
- Presents everything reachable as broken.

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

### Further problems

Five more on the same pattern, from a first interview to a staff one. Open one and write it in your browser.

<div class="lesson-step" data-step="ladder"></div>

<div class="lesson-static">

#### The paint bucket tool (junior)

grid is a list of rows of colour names. Starting at [row, column], change that square and every square of the same colour connected to it up, down, left or right to colour. Return the new grid and leave the one given as it was.

<details>
<summary>One solution</summary>

```js
function fill(grid, row, column, colour) {
  const out = grid.map((line) => [...line]);
  const from = out[row][column];
  if (from === colour) return out;
  const stack = [[row, column]];
  while (stack.length) {
    const [y, x] = stack.pop();
    if (out[y]?.[x] !== from) continue;
    out[y][x] = colour;
    stack.push([y + 1, x], [y - 1, x], [y, x + 1], [y, x - 1]);
  }
  return out;
}
```

</details>

#### Fill in the closed off areas (mid)

rows is a list of strings of equal length made of "#" walls and "." floor. Floor that cannot reach the edge of the grid by moving up, down, left or right is closed off. Return the rows with every closed off square turned into "#".

<details>
<summary>One solution</summary>

```js
function closeOff(rows) {
  const height = rows.length;
  const width = rows[0]?.length ?? 0;
  const open = new Set();
  const stack = [];
  const visit = (y, x) => {
    const key = y * width + x;
    if (y < 0 || x < 0 || y >= height || x >= width || rows[y][x] !== '.' || open.has(key)) return;
    open.add(key);
    stack.push([y, x]);
  };
  // Search inwards from the edge: whatever it reaches is not closed off.
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) if (y === 0 || x === 0 || y === height - 1 || x === width - 1) visit(y, x);
  }
  while (stack.length) {
    const [y, x] = stack.pop();
    visit(y + 1, x);
    visit(y - 1, x);
    visit(y, x + 1);
    visit(y, x - 1);
  }
  return rows.map((row, y) => [...row].map((square, x) => (open.has(y * width + x) ? '.' : '#')).join(''));
}
```

</details>

#### Count the different shapes (mid)

rows is a list of strings of "#" and ".". A shape is a group of "#" connected up, down, left or right. Two shapes are the same when one can be slid onto the other without turning or flipping it. Return the number of different shapes.

<details>
<summary>One solution</summary>

```js
function shapes(rows) {
  const seen = new Set();
  const found = new Set();
  rows.forEach((row, top) => {
    [...row].forEach((square, left) => {
      if (square !== '#' || seen.has(`${top},${left}`)) return;
      const cells = [];
      const stack = [[top, left]];
      while (stack.length) {
        const [y, x] = stack.pop();
        if (rows[y]?.[x] !== '#' || seen.has(`${y},${x}`)) continue;
        seen.add(`${y},${x}`);
        // Measured from the first square found, so position drops out.
        cells.push(`${y - top},${x - left}`);
        stack.push([y + 1, x], [y - 1, x], [y, x + 1], [y, x - 1]);
      }
      found.add(cells.sort().join(';'));
    });
  });
  return found.size;
}
```

</details>

#### The shortest way if you may break some walls (senior)

rows is a list of strings of "." floor and "#" wall. Return the fewest steps up, down, left or right from the top left square to the bottom right one, when you may walk through at most k wall squares, or -1. Both corners are floor.

<details>
<summary>One solution</summary>

```js
function fewest(rows, k) {
  const height = rows.length;
  const width = rows[0].length;
  // The same square with more breaks left is a different place to be.
  const best = rows.map((row) => [...row].map(() => -1));
  let frontier = [[0, 0, k]];
  best[0][0] = k;
  for (let steps = 0; frontier.length; steps += 1) {
    const next = [];
    for (const [y, x, left] of frontier) {
      if (y === height - 1 && x === width - 1) return steps;
      for (const [ny, nx] of [[y + 1, x], [y - 1, x], [y, x + 1], [y, x - 1]]) {
        if (ny < 0 || nx < 0 || ny >= height || nx >= width) continue;
        const remaining = left - (rows[ny][nx] === '#' ? 1 : 0);
        if (remaining <= best[ny][nx]) continue;
        best[ny][nx] = remaining;
        next.push([ny, nx, remaining]);
      }
    }
    frontier = next;
  }
  return -1;
}
```

</details>

#### Collect every key (staff)

rows is a list of strings. "@" is the start, "." floor, "#" wall, a lower case letter from a to f a key that appears at most once, and the matching upper case letter its door, which opens once you hold the key. You move up, down, left or right. Return the fewest steps that collect every key, or -1.

<details>
<summary>One solution</summary>

```js
function collect(rows) {
  let start = null;
  let all = 0;
  rows.forEach((row, y) => [...row].forEach((square, x) => {
    if (square === '@') start = [y, x, 0];
    if (square >= 'a' && square <= 'f') all |= 1 << (square.charCodeAt(0) - 97);
  }));
  // A state is where you stand and which keys you hold.
  const seen = new Set([`${start}`]);
  let frontier = [start];
  for (let steps = 0; frontier.length; steps += 1) {
    const next = [];
    for (const [y, x, keys] of frontier) {
      if (keys === all) return steps;
      for (const [ny, nx] of [[y + 1, x], [y - 1, x], [y, x + 1], [y, x - 1]]) {
        const square = rows[ny]?.[nx];
        if (square === undefined || square === '#') continue;
        if (square >= 'A' && square <= 'F' && !(keys & (1 << (square.charCodeAt(0) - 65)))) continue;
        const holding = square >= 'a' && square <= 'f' ? keys | (1 << (square.charCodeAt(0) - 97)) : keys;
        const state = [ny, nx, holding];
        if (seen.has(`${state}`)) continue;
        seen.add(`${state}`);
        next.push(state);
      }
    }
    frontier = next;
  }
  return -1;
}
```

</details>

</div>
