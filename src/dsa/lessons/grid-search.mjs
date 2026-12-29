// One lesson as data. tests/unit/dsa-lessons.mjs runs every piece of code and checks every answer here.

const open = (side) => Array.from({ length: side }, () => '.'.repeat(side));

export default {
  slug: "grid-search",
  fn: "fewestSteps",
  title: "Grid search: the fewest steps across a floor",
  summary: "Explore in rings from the start, so the first time you reach a place is by a shortest way.",

  workBug: {
    story: "A warehouse screen showed the shortest walk from the packing desk to a shelf. It tried every walk and kept the best. On the small test floor it was instant. On the real floor plan it never finished.",
    code: [
      "function fewestSteps(grid) {",
      "  const seen = new Set();",
      "  const walk = (r, c) => {",
      "    if (grid[r]?.[c] !== '.' || seen.has(`${r},${c}`)) return Infinity;",
      "    if (r === grid.length - 1 && c === grid[0].length - 1) return 0;",
      "    seen.add(`${r},${c}`);",
      "    const best = 1 + Math.min(walk(r + 1, c), walk(r, c + 1), walk(r - 1, c), walk(r, c - 1));",
      "    seen.delete(`${r},${c}`);",
      "    return best;",
      "  };",
      "  const steps = walk(0, 0);",
      "  return steps === Infinity ? -1 : steps;",
      "}",
    ].join('\n'),
    why: "The number of different walks grows explosively with the size of the floor.",
  },

  predict: {
    question: "This version stops at the first way it finds. It tries down, then up, then right, then left. On an open floor of three rows and three columns, what does it return?",
    code: [
      "function fewestSteps(grid) {",
      "  const seen = new Set();",
      "  const walk = (r, c, taken) => {",
      "    if (grid[r]?.[c] !== '.' || seen.has(`${r},${c}`)) return -1;",
      "    if (r === grid.length - 1 && c === grid[0].length - 1) return taken;",
      "    seen.add(`${r},${c}`);",
      "    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {",
      "      const found = walk(r + dr, c + dc, taken + 1);",
      "      if (found >= 0) return found;",
      "    }",
      "    return -1;",
      "  };",
      "  return walk(0, 0, 0);",
      "}",
    ].join('\n'),
    args: [['...', '...', '...']],
    options: ["4", "6", "8"],
    answer: "8",
    hint: "It goes as far down as it can before it tries anything else.",
    because: "It goes down twice, right once, then climbs the middle column before it gets to the last one. It found a way, not the shortest, which is 4 steps.",
  },

  trace: {
    legend: "The next cell taken from the queue is {}",
    columns: ["Cell taken", "Steps from the start", "Cells waiting after it"],
    asks: ["Steps from the start", "Cells now waiting"],
    words: ["the number of steps", "the number waiting"],
    done: "That is the whole search. Cells left the queue in order of distance.",
    rows: [["row 1, column 1", 0, 2], ["row 2, column 1", 1, 2], ["row 1, column 2", 1, 2], ["row 3, column 1", 2, 2], ["row 1, column 3", 2, 2], ["row 3, column 2", 3, 2], ["row 2, column 3", 3, 1], ["row 3, column 3", 4, 0]],
    run: () => {
      const grid = ['...', '.#.', '...'];
      const queue = [[0, 0, 0]];
      const seen = new Set(['0,0']);
      const rows = [];
      for (let head = 0; head < queue.length; head += 1) {
        const [r, c, taken] = queue[head];
        for (const [dr, dc] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
          const key = `${r + dr},${c + dc}`;
          if (grid[r + dr]?.[c + dc] !== '.' || seen.has(key)) continue;
          seen.add(key);
          queue.push([r + dr, c + dc, taken + 1]);
        }
        rows.push([`row ${r + 1}, column ${c + 1}`, taken, queue.length - head - 1]);
      }
      return rows;
    },
  },

  example: {
    steps: [
      { goal: "Number the cells and record the steps to each", code: "function fewestSteps(grid) {\n  const height = grid.length;\n  const width = grid[0].length;\n  if (grid[0][0] === '#') return -1;\n  const steps = new Map([[0, 0]]);\n  const queue = [0];" },
      { goal: "Take the oldest cell, and stop if it is the goal", code: "  for (let head = 0; head < queue.length; head += 1) {\n    const cell = queue[head];\n    const row = Math.floor(cell / width);\n    const col = cell % width;\n    if (cell === height * width - 1) return steps.get(cell);" },
      { goal: "Queue each open neighbour the first time it is seen", code: "    for (const [dr, dc] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {\n      const r = row + dr;\n      const c = col + dc;\n      const next = r * width + c;\n      if (grid[r]?.[c] !== '.' || steps.has(next)) continue;\n      steps.set(next, steps.get(cell) + 1);\n      queue.push(next);\n    }\n  }\n  return -1;\n}" },
    ],
    cost: "Each cell enters the queue once and looks at four neighbours, so the work grows with the area.",
  },

  parsons: {
    // Each wrong line, and the right one it could be mistaken for.
    distractors: [
      { wrong: "    const cell = queue.pop();", instead: "    const cell = queue[head];" },
      { wrong: "      steps.set(next, steps.size);", instead: "      steps.set(next, steps.get(cell) + 1);" },
    ],
  },

  write: {
    starter: "function fewestSteps(grid) {\n  // grid is a list of equal length strings: '.' is open and '#' is a wall.\n  // Start top left, finish bottom right, move up, down, left or right.\n  // Return the fewest moves, or -1 when there is no way.\n  return -1;\n}\n",
    tests: [
      { name: "an open floor", call: 'fewestSteps', args: [['...', '...', '...']], expected: 4 },
      { name: "the long way round", call: 'fewestSteps', args: [['.#...', '.#.#.', '...#.']], expected: 10 },
      { name: "no way through", call: 'fewestSteps', args: [['.#.', '##.', '...']], expected: -1 },
      { name: "one cell", call: 'fewestSteps', args: [['.']], expected: 0 },
      { name: "the start is a wall", call: 'fewestSteps', args: [['#.', '..']], expected: -1 },
      { name: "the goal is a wall", call: 'fewestSteps', args: [['..', '.#']], expected: -1 },
      { name: "40 by 40 open floor, in time", call: 'fewestSteps', args: [open(40)], expected: 78 },
    ],
  },

  twist: {
    fn: "minutesToReachAll",
    prompt: "Write minutesToReachAll(grid): cells marked 'u' hold an update, which passes each minute to every open neighbour. Return the minutes until every open cell has it, or -1 if some never will.",
    starter: "function minutesToReachAll(grid) {\n  // 'u' holds the update, '.' is open and '#' is a wall. Each minute it passes\n  // up, down, left and right. Return the minutes until every open cell has it,\n  // or -1 if some never will.\n  return -1;\n}\n",
    driver: '',
    solution: [
      "function minutesToReachAll(grid) {",
      "  const width = grid[0].length;",
      "  const cells = grid.join('');",
      "  const when = new Map();",
      "  const queue = [];",
      "  for (let i = 0; i < cells.length; i += 1) {",
      "    if (cells[i] === 'u') {",
      "      when.set(i, 0);",
      "      queue.push(i);",
      "    }",
      "  }",
      "  let last = 0;",
      "  for (let head = 0; head < queue.length; head += 1) {",
      "    const row = Math.floor(queue[head] / width);",
      "    const col = queue[head] % width;",
      "    last = when.get(queue[head]);",
      "    for (const [r, c] of [[row + 1, col], [row, col + 1], [row - 1, col], [row, col - 1]]) {",
      "      const next = r * width + c;",
      "      if (grid[r]?.[c] !== '.' || when.has(next)) continue;",
      "      when.set(next, last + 1);",
      "      queue.push(next);",
      "    }",
      "  }",
      "  const open = [...cells].filter((cell) => cell !== '#').length;",
      "  return when.size === open ? last : -1;",
      "}",
    ].join('\n'),
    tests: [
      { name: "from one corner", call: 'minutesToReachAll', args: [['u..', '...', '...']], expected: 4 },
      { name: "from both ends", call: 'minutesToReachAll', args: [['u...u']], expected: 2 },
      { name: "behind a wall", call: 'minutesToReachAll', args: [['u#.']], expected: -1 },
      { name: "everyone has it", call: 'minutesToReachAll', args: [['uu', 'uu']], expected: 0 },
      { name: "nobody has it", call: 'minutesToReachAll', args: [['..']], expected: -1 },
      { name: "round a wall", call: 'minutesToReachAll', args: [['u#.', '...']], expected: 4 },
      { name: "it goes up and left too", call: 'minutesToReachAll', args: [['..', '.u']], expected: 2 },
      { name: "a corridor of 100,000, in time", call: 'minutesToReachAll', args: [['u' + '.'.repeat(99_999)]], expected: 99_999 },
    ],
  },

  // A second job for the same pattern, met without rereading the lesson.
  again: {
    fn: 'largestArea',
    prompt: 'grid is a list of strings in which # is a damaged square and . is a sound one. Damaged squares that touch up, down, left or right form one patch. Return the number of squares in the largest patch, or 0 if nothing is damaged. The grid can be 500 by 500, with every square damaged.',
    starter: 'function largestArea(grid) {\n  \n}\n',
    solution: [
      'function largestArea(grid) {',
      '  const rows = grid.length;',
      '  const cols = grid[0]?.length ?? 0;',
      '  const seen = new Uint8Array(rows * cols);',
      '  let best = 0;',
      '  for (let start = 0; start < rows * cols; start += 1) {',
      '    if (seen[start] || grid[Math.floor(start / cols)][start % cols] !== \'#\') continue;',
      '    seen[start] = 1;',
      '    const todo = [start];',
      '    let size = 0;',
      '    while (todo.length) {',
      '      const cell = todo.pop();',
      '      size += 1;',
      '      const r = Math.floor(cell / cols);',
      '      const c = cell % cols;',
      '      for (const [nr, nc] of [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) {',
      '        const next = nr * cols + nc;',
      '        if (grid[nr]?.[nc] === \'#\' && !seen[next]) {',
      '          seen[next] = 1;',
      '          todo.push(next);',
      '        }',
      '      }',
      '    }',
      '    best = Math.max(best, size);',
      '  }',
      '  return best;',
      '}',
    ].join('\n'),
    tests: [
      { name: 'no grid', call: 'largestArea', args: [[]], expected: 0 },
      { name: 'nothing damaged', call: 'largestArea', args: [['...', '...']], expected: 0 },
      { name: 'corners do not touch', call: 'largestArea', args: [['#..', '.#.', '..#']], expected: 1 },
      { name: 'two patches', call: 'largestArea', args: [['##.#', '.#.#', '##.#']], expected: 5 },
      { name: 'a bent patch', call: 'largestArea', args: [['###', '..#', '###']], expected: 7 },
      { name: '250,000 damaged squares, in time', call: 'largestArea', args: [Array.from({ length: 500 }, () => '#'.repeat(500))], expected: 250_000 },
    ],
  },

  uses: "The same search finds the fewest clicks between pages, the hops between accounts, and the reach of a change through a graph.",
};
