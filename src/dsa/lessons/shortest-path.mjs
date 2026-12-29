// One lesson as data. tests/unit/dsa-lessons.mjs runs every piece of code and checks every answer here.

// A row of forks: a cheap way and a dear way between each pair of joins.
const forks = (count) => Array.from({ length: count }, (_, i) => {
  const at = i * 3;
  return [[at, at + 1, 1], [at + 1, at + 3, 1], [at, at + 2, 2], [at + 2, at + 3, 2]];
}).flat();

export default {
  slug: "shortest-path",
  fn: "cheapestCost",
  title: "Dijkstra: the cheapest route",
  summary: "Settle the cheapest unsettled place first. With no negative costs, its price can never drop.",

  workBug: {
    story: "A service chose how to send a request between regions by total delay. It tried every route and kept the cheapest. With a few links that was instant. As links were added, choosing the route took longer than the request.",
    code: [
      "function cheapestCost(count, links, from, to) {",
      "  const next = Array.from({ length: count }, () => []);",
      "  for (const [a, b, cost] of links) next[a].push([b, cost]);",
      "  const seen = new Set();",
      "  const walk = (node) => {",
      "    if (node === to) return 0;",
      "    seen.add(node);",
      "    let best = Infinity;",
      "    for (const [b, cost] of next[node]) {",
      "      if (!seen.has(b)) best = Math.min(best, cost + walk(b));",
      "    }",
      "    seen.delete(node);",
      "    return best;",
      "  };",
      "  const found = walk(from);",
      "  return found === Infinity ? -1 : found;",
      "}",
    ].join('\n'),
    why: "Each fork in a row of forks doubles the number of routes.",
  },

  predict: {
    question: "This version always takes the cheapest link from where it stands. Links go from 0 to 1 for 1, from 1 to 2 for 9, and from 0 to 2 for 5. What does it say 0 to 2 costs?",
    code: [
      "function cheapestCost(count, links, from, to) {",
      "  let node = from;",
      "  let total = 0;",
      "  const seen = new Set([from]);",
      "  while (node !== to) {",
      "    const ways = links.filter(([a, b]) => a === node && !seen.has(b)).sort((x, y) => x[2] - y[2]);",
      "    if (!ways.length) return -1;",
      "    const [, b, cost] = ways[0];",
      "    total += cost;",
      "    node = b;",
      "    seen.add(b);",
      "  }",
      "  return total;",
      "}",
    ].join('\n'),
    args: [3, [[0, 1, 1], [1, 2, 9], [0, 2, 5]], 0, 2],
    options: ["5", "9", "10"],
    answer: "10",
    hint: "Which link does it take first, and can it go back?",
    because: "It takes the link costing 1, and is then stuck with the 9. The direct link costs 5. A cheap first step says nothing about the whole route.",
  },

  trace: {
    legend: "Links: 0 to 1 costs 4, 0 to 2 costs 1, 2 to 1 costs 2, 1 to 3 costs 1, 2 to 3 costs 5, 3 to 4 costs 3. The next node settled is {}",
    columns: ["Node settled", "Its cost", "Priced but not settled"],
    asks: ["Cost to reach it", "Nodes priced and waiting"],
    words: ["the cost", "the number waiting"],
    done: "That is the whole run. Node 1 was priced at 4 and later dropped to 3, before it was settled.",
    rows: [["node 0", 0, 2], ["node 2", 1, 2], ["node 1", 3, 1], ["node 3", 4, 1], ["node 4", 7, 0]],
    run: () => {
      const links = [[0, 1, 4], [0, 2, 1], [2, 1, 2], [1, 3, 1], [2, 3, 5], [3, 4, 3]];
      const price = new Map([[0, 0]]);
      const done = new Set();
      const rows = [];
      while (done.size < price.size) {
        const [node, cost] = [...price].filter(([n]) => !done.has(n)).sort((a, b) => a[1] - b[1])[0];
        done.add(node);
        for (const [a, b, step] of links) {
          if (a === node) price.set(b, Math.min(price.get(b) ?? Infinity, cost + step));
        }
        rows.push([`node ${node}`, cost, price.size - done.size]);
      }
      return rows;
    },
  },

  example: {
    steps: [
      { goal: "List the links from each node, and price only the start", code: "function cheapestCost(count, links, from, to) {\n  const next = Array.from({ length: count }, () => []);\n  for (const [a, b, cost] of links) next[a].push([b, cost]);\n  const price = new Array(count).fill(Infinity);\n  price[from] = 0;\n  const done = new Set();" },
      { goal: "Pick the cheapest node that is not settled", code: "  while (done.size < count) {\n    let node = -1;\n    for (let i = 0; i < count; i += 1) {\n      if (!done.has(i) && (node === -1 || price[i] < price[node])) node = i;\n    }\n    if (price[node] === Infinity) break;\n    if (node === to) return price[node];" },
      { goal: "Settle it, and lower the price of its neighbours", code: "    done.add(node);\n    for (const [b, cost] of next[node]) {\n      price[b] = Math.min(price[b], price[node] + cost);\n    }\n  }\n  return -1;\n}" },
    ],
    cost: "This reads every node to find the cheapest one. A heap finds it faster and is the next step on a large graph.",
  },

  parsons: {
    // Each wrong line, and the right one it could be mistaken for.
    distractors: [
      { wrong: "      if (!done.has(i) && (node === -1 || i < node)) node = i;", instead: "      if (!done.has(i) && (node === -1 || price[i] < price[node])) node = i;" },
      { wrong: "      price[b] = Math.min(price[b], cost);", instead: "      price[b] = Math.min(price[b], price[node] + cost);" },
    ],
  },

  write: {
    starter: "function cheapestCost(count, links, from, to) {\n  // Nodes are 0 to count - 1. Each link [a, b, cost] goes one way, and no cost is negative.\n  // Return the cheapest total from \"from\" to \"to\", or -1 when there is no route.\n  return -1;\n}\n",
    tests: [
      { name: "a direct link beats a cheap start", call: 'cheapestCost', args: [3, [[0, 1, 1], [1, 2, 9], [0, 2, 5]], 0, 2], expected: 5 },
      { name: "two steps beat one", call: 'cheapestCost', args: [3, [[0, 1, 2], [1, 2, 2], [0, 2, 9]], 0, 2], expected: 4 },
      { name: "links go one way", call: 'cheapestCost', args: [2, [[1, 0, 1]], 0, 1], expected: -1 },
      { name: "already there", call: 'cheapestCost', args: [3, [[0, 1, 1]], 2, 2], expected: 0 },
      { name: "a price that drops later", call: 'cheapestCost', args: [4, [[0, 1, 10], [0, 2, 1], [2, 1, 1], [1, 3, 1]], 0, 3], expected: 3 },
      { name: "a loop with a cheaper way through it", call: 'cheapestCost', args: [4, [[0, 1, 10], [0, 2, 1], [1, 2, 1], [2, 1, 1], [1, 3, 1]], 0, 3], expected: 3 },
      { name: "two links between the same nodes", call: 'cheapestCost', args: [2, [[0, 1, 1], [0, 1, 5]], 0, 1], expected: 1 },
      { name: "40 forks in a row, in time", call: 'cheapestCost', args: [121, forks(40), 0, 120], expected: 80 },
    ],
  },

  twist: {
    fn: "timeToReachAll",
    prompt: "Write timeToReachAll(count, links, from): a change leaves \"from\" and takes the link cost to cross each link. Return when the last node has it, or -1 if some node never gets it.",
    starter: "function timeToReachAll(count, links, from) {\n  // Nodes are 0 to count - 1. Each link [a, b, cost] goes one way, and no cost\n  // is negative. Return when the last node has it, or -1 if some node never does.\n  return -1;\n}\n",
    driver: '',
    solution: [
      "function timeToReachAll(count, links, from) {",
      "  const next = Array.from({ length: count }, () => []);",
      "  for (const [a, b, cost] of links) next[a].push([b, cost]);",
      "  const price = new Array(count).fill(Infinity);",
      "  price[from] = 0;",
      "  const done = new Set();",
      "  while (done.size < count) {",
      "    let node = -1;",
      "    for (let i = 0; i < count; i += 1) {",
      "      if (!done.has(i) && (node === -1 || price[i] < price[node])) node = i;",
      "    }",
      "    if (price[node] === Infinity) return -1;",
      "    done.add(node);",
      "    for (const [b, cost] of next[node]) price[b] = Math.min(price[b], price[node] + cost);",
      "  }",
      "  return Math.max(...price);",
      "}",
    ].join('\n'),
    tests: [
      { name: "the longer link loses", call: 'timeToReachAll', args: [3, [[0, 1, 2], [0, 2, 7], [1, 2, 1]], 0], expected: 3 },
      { name: "nothing connects", call: 'timeToReachAll', args: [2, [], 0], expected: -1 },
      { name: "one node", call: 'timeToReachAll', args: [1, [], 0], expected: 0 },
      { name: "from the middle", call: 'timeToReachAll', args: [3, [[1, 0, 4], [1, 2, 4]], 1], expected: 4 },
      { name: "a price that drops later", call: 'timeToReachAll', args: [4, [[0, 1, 5], [0, 2, 1], [2, 1, 1], [1, 3, 1]], 0], expected: 3 },
      { name: "the link points the other way", call: 'timeToReachAll', args: [2, [[1, 0, 1]], 0], expected: -1 },
      { name: "40 forks in a row, in time", call: 'timeToReachAll', args: [121, forks(40), 0], expected: 80 },
    ],
  },

  uses: "The same idea routes network traffic and prices a path through a map.",
};
