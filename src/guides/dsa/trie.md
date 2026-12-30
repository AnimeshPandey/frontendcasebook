---
title: "Trie: walk a prefix, do not scan the list"
description: "Store shared beginnings once and count the words under each. Predict, trace, put the lines in order, then write it in your browser."
order: 18
checked: 2026-12-30
lesson: trie
sources:
  - name: "MDN: Map"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Map
  - name: "MDN: String iterator"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/Symbol.iterator
  - name: "MDN: String.prototype.startsWith"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/startsWith
  - name: "NIST Dictionary of Algorithms: trie"
    url: https://xlinux.nist.gov/dads/HTML/trie.html
  - name: "PostgreSQL: operator classes for prefix matching"
    url: https://www.postgresql.org/docs/current/indexes-opclass.html
  - name: "PostgreSQL: pg_trgm"
    url: https://www.postgresql.org/docs/current/pgtrgm.html
related:
  - coding/tries
  - dsa/maps-and-sets
  - dsa/binary-search
---

## In brief

A command palette showed how many commands matched what had been typed. It filtered the whole list on every search. With tens of thousands of generated commands and a replay of saved searches, the report page never finished. The story is made up.

```js
function countPrefixes(words, prefixes) {
  return prefixes.map((prefix) => words.filter((word) => word.startsWith(prefix)).length);
}
```

Every search reads every word, so the work grows with words times searches.

Store the words as a tree of letters. Words that begin alike share their first nodes, and each node is one prefix. A search walks its own letters, and a count kept at each node answers at once.

## How it works

The tree is a trie, also called a prefix tree. Building it costs one step for each letter stored. After that, the cost of a search depends on the length of what was typed and not on the number of words. `for...of` walks a string by code point, so a character outside the basic plane stays in one piece.

### Predict

This version adds one to the count where each word ends. The words are car, cart and dog. What does it return for the searches ca and car: `[2,2]`, `[0,1]` or `[0,2]`?

```js
function countPrefixes(words, prefixes) {
  const root = { count: 0, next: new Map() };
  for (const word of words) {
    let node = root;
    for (const letter of word) {
      if (!node.next.has(letter)) node.next.set(letter, { count: 0, next: new Map() });
      node = node.next.get(letter);
    }
    node.count += 1;
  }
  return prefixes.map((prefix) => {
    let node = root;
    for (const letter of prefix) {
      node = node.next.get(letter);
      if (!node) return 0;
    }
    return node.count;
  });
}
```

<div class="lesson-step" data-step="predict"></div>

<details>
<summary>Answer</summary>

It returns `[0,1]`. Only the last letter of each word was counted, so ca shows none and car shows only itself. Count at every node the word passes through.

</details>

### Trace it

The words to, tea, ten, in and inn are added in that order. After each, how many nodes are there, not counting the root, and how many words start with t?

<div class="lesson-step" data-step="trace"></div>

<details>
<summary>The whole table</summary>

| Word added | Nodes | Words starting with t |
|---|---|---|
| to | 2 | 1 |
| tea | 4 | 2 |
| ten | 5 | 3 |
| in | 7 | 3 |
| inn | 8 | 3 |

</details>

### Read a solution

```js
function countPrefixes(words, prefixes) {
  // The root is the empty prefix.
  const root = { count: 0, next: new Map() };
  for (const word of words) {
    let node = root;
    node.count += 1;
    // Count at every node the word passes.
    for (const letter of word) {
      if (!node.next.has(letter)) node.next.set(letter, { count: 0, next: new Map() });
      node = node.next.get(letter);
      node.count += 1;
    }
  }
  return prefixes.map((prefix) => {
    let node = root;
    for (const letter of prefix) {
      node = node.next.get(letter);
      if (!node) return 0;
    }
    // The words under this prefix.
    return node.count;
  });
}
```

### Put it in order

<div class="lesson-step" data-step="order"></div>

The lines are those of the solution above, mixed with two that look right and are not.

<div class="lesson-static">

```text
}
if (!node.next.has(letter)) node.next.set(letter, { count: 0, next: new Map() });
let node = root;
function countPrefixes(words, prefixes) {
}
}
for (const letter of prefix) {
}
node = node.next.get(letter);
node.count += 1;
const root = { count: 0, next: new Map() };
node.count = 1;
return node.count;
node = node.next.get(letter);
return prefixes.map((prefix) => {
node.count += 1;
for (const letter of word) {
for (const word of words) {
return node.next.size;
});
if (!node) return 0;
let node = root;
```

</div>

### Why it works

Each node stands for one prefix and counts the words that pass through it, which is the number of words that start that way. Adding a word walks down once. A search walks down its own letters and reads the number there.

### Mistakes that look right

| The change | Call | Should give | Gives |
|---|---|---|---|
| Does not count at the root | `countPrefixes(["a","b"], [""])` | `[2]` | `[0]` |
| Makes a new node for every letter | `countPrefixes(["car","cart"], ["ca"])` | `[2]` | `[1]` |
| Counts only where a word ends | `countPrefixes(["car","cart"], ["ca"])` | `[2]` | `[0]` |
| Skips the last letter of the search | `countPrefixes(["cat"], ["car"])` | `[0]` | `[1]` |

### What it costs

A search takes one step for each letter of the prefix, however many words there are. The price is memory: a node, with its own map, for every different prefix.

The counts run as many searches as there are words, each for the first four letters of one. The trie is counted by map reads and writes, including those that build it, and the filter by words tested. The words are numbered codes such as w000123.

| Words | Trie | Filter every word |
|---|---|---|
| 1,000 | 19,114 | 1,000,000 |
| 2,000 | 38,225 | 4,000,000 |
| 4,000 | 76,447 | 16,000,000 |

## Where it breaks in production

- **Memory.** A node for each letter, each with its own `Map`, is heavy. A sorted array with two binary searches answers prefix counts in far less room.
- **Case and accents.** Lower the case and normalise the text the same way when storing and when searching.
- **Matching in the middle.** A trie finds beginnings only. "Contains" needs another index.
- **A changing list.** Removing a word means lowering counts and pruning empty nodes. Rebuilding can be simpler if changes are rare.

## Trade-offs

| Way | One search | Memory | Use when |
|---|---|---|---|
| Filter the list | Reads every word | None extra | A few hundred words |
| Sorted array and binary search | A few comparisons | The words once | The list changes rarely |
| Trie | One step per letter | Heavy | Many searches, frequent changes, or ranking by prefix |

### If the question changes

| If you are asked for | Change | Call | Gives |
|---|---|---|---|
| How often that whole word was added | Count only at the last letter | `countPrefixes(["a","a","ab"], ["a"])` | `[2]` |
| Words that end with the search | Add and search words backwards | `countPrefixes(["running","sing","run"], ["ing"])` | `[2]` |
| Capitals do not matter | Fold the case of both the same way | `countPrefixes(["Car","cart"], ["CA"])` | `[2]` |

Plain lower casing is enough for English, not for every language.

### When to use something else

- The list rarely changes: a sorted array and two binary searches take far less memory.
- The words are in a database: an index that serves prefix matches.
- The search may match the middle of a word: an index of three letter pieces, for searches of three letters or more.

## Interview questions

### Trie or sorted array for autocomplete? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** I ask how large the list is and how often it changes. A sorted array with binary search finds the range for a prefix, uses little memory and is simple. A trie pays in memory and earns it when words arrive often or each node holds something, such as a count or the best results.

**Follow-ups**

- How do you return the ten most used matches?
- Where would this run, browser or server?

**Red flags**

- Says a trie is always faster without mentioning memory.

</details>

### Design search suggestions. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Wait briefly after typing, cancel the older request, and ignore answers that arrive late. On the server, keep the top few results per prefix, built offline from real queries, with filtering for harmful ones. Cache short prefixes, and say how stale a suggestion may be.

**Follow-ups**

- A word is trending this minute.
- How do you measure whether suggestions help?

**Red flags**

- Sends a request on every key with no cancelling.

</details>

### Make a trie use less memory. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Join chains of single children into one edge labelled with a string, store child links in compact arrays when the alphabet is small, or give up the tree for a sorted array. I measure before choosing.

**Follow-ups**

- What breaks when edges hold strings?
- The index must load in a browser. How do you ship it?

**Red flags**

- Quotes a saving with no measurement.

</details>

### Words are added and removed every few minutes. How do you keep the counts right while searches run? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Adding walks down and raises each count. Removing must first check that this exact word was added, which needs a second count of the words ending at each node, because a path alone may belong to a longer word. Then it lowers the counts on the path and drops nodes that reach zero. In a server with one thread, each update can finish before the next search. If rebuilding is simpler, I build a new trie on the side and swap the reference, so searches never see half of one. That needs room for two copies, and building must not block requests.

**Follow-ups**

- The same word is added twice and removed once. What should happen?
- How would you test that the counts stay right?

**Red flags**

- Lowers counts without checking the word exists.
- Rebuilds the whole trie on every request.

</details>

### Suggestions built from what users type have shown something private. How should the system be designed? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** First remove it: a block list read when suggestions are served takes effect in minutes, without a rebuild. I purge server and CDN caches, and keep browser caching short. Then fix the source. A query should become a suggestion only after many different people have typed it, above a threshold agreed with privacy, with patterns such as emails and long numbers removed before storage. A threshold lowers the risk without removing it. A person's own history stays separate and is shown only to them. I keep a way to report a suggestion, and test the filters with real cases.

**Follow-ups**

- One person types the same thing a thousand times. Does it appear?
- How long do you keep the raw queries?

**Red flags**

- Waits for the next nightly rebuild to remove it.
- Suggests other people's queries after a single use.

</details>

## Practise

**Exercise.** Write `countPrefixes` and run the tests. The last one has 50,000 words and 20,000 searches, so filtering the list each time runs out of time.

Then write `shortestPrefixes(words)`: for each word, the shortest beginning that no other word has.

<div class="lesson-step" data-step="write"></div>

<div class="lesson-step" data-step="twist"></div>

**Expected result.** All six tests pass in the first box and all four in the second.

The same tree drives autocomplete, routes addresses by path and finds the shortest command that is not ambiguous.

### Further problems

Five more on the same pattern, from a first interview to a staff one. Open one and write it in your browser.

<div class="lesson-step" data-step="ladder"></div>

<div class="lesson-static">

#### What every path starts with (junior)

words is a list of lower case strings. Return the longest beginning that all of them share, or "" when they share none or the list is empty.

<details>
<summary>One solution</summary>

```js
function sharedStart(words) {
  if (!words.length) return '';
  let end = words[0].length;
  for (const word of words) {
    let i = 0;
    while (i < end && word[i] === words[0][i]) i += 1;
    end = i;
  }
  return words[0].slice(0, end);
}
```

</details>

#### Search with a letter missing (mid)

words is a list of lower case words. For each pattern, say whether some word matches it, where "." stands for exactly one letter and every other character stands for itself. A match covers the whole word.

<details>
<summary>One solution</summary>

```js
function matches(words, patterns) {
  const root = {};
  for (const word of words) {
    let node = root;
    for (const letter of word) node = node[letter] ??= {};
    node.end = true;
  }
  const find = (node, pattern, at) => {
    if (at === pattern.length) return Boolean(node.end);
    const letter = pattern[at];
    if (letter !== '.') return Boolean(node[letter]) && find(node[letter], pattern, at + 1);
    // A wildcard tries every branch. The word marker is not a branch.
    return Object.keys(node).some((key) => key !== 'end' && find(node[key], pattern, at + 1));
  };
  // "end" is three letters, so it cannot be mistaken for a one letter branch.
  return patterns.map((pattern) => find(root, pattern, 0));
}
```

</details>

#### Replace words with their roots (mid)

roots is a list of lower case words, and sentence is lower case words separated by single spaces. Replace every word that begins with a root by the shortest such root. Leave other words as they are.

<details>
<summary>One solution</summary>

```js
function shorten(roots, sentence) {
  const root = {};
  for (const word of roots) {
    let node = root;
    for (const letter of word) node = node[letter] ??= {};
    node.end = true;
  }
  const cut = (word) => {
    let node = root;
    for (let i = 0; i < word.length; i += 1) {
      node = node[word[i]];
      if (!node) break;
      // The first marked node on the way down is the shortest root.
      if (node.end) return word.slice(0, i + 1);
    }
    return word;
  };
  return sentence.split(' ').map(cut).join(' ');
}
```

</details>

#### Which route answers this path (senior)

routes is a list of patterns such as "/users/:id/posts". A part that starts with ":" matches any one part. For each path return the pattern that matches all of its parts, or null. When several match, compare them part by part from the left and prefer the one with a fixed part where the other has a ":" part. No two routes differ only in the names after ":".

<details>
<summary>One solution</summary>

```js
function route(routes, paths) {
  const root = { fixed: new Map() };
  for (const pattern of routes) {
    let node = root;
    for (const part of pattern.split('/').filter(Boolean)) {
      if (part.startsWith(':')) node = node.any ??= { fixed: new Map() };
      else {
        if (!node.fixed.has(part)) node.fixed.set(part, { fixed: new Map() });
        node = node.fixed.get(part);
      }
    }
    node.pattern = pattern;
  }
  const find = (node, parts, at) => {
    if (at === parts.length) return node.pattern ?? null;
    // The fixed branch first. If it leads nowhere, come back and try the open one.
    const fixed = node.fixed.get(parts[at]);
    const found = fixed ? find(fixed, parts, at + 1) : null;
    return found ?? (node.any ? find(node.any, parts, at + 1) : null);
  };
  return paths.map((path) => find(root, path.split('/').filter(Boolean), 0));
}
```

</details>

#### Which words can be traced (staff)

grid is a list of strings of equal length, at most 12 by 12, and words is a list of up to 20,000 words of 1 to 10 lower case letters. A word can be traced when its letters can be found on squares that step up, down, left or right, using no square twice. Return the words that can be traced, in the order listed and without repeats.

<details>
<summary>One solution</summary>

```js
function traceable(grid, words) {
  // All the words in one tree, so one walk of the grid looks for all of them at once.
  const root = new Map();
  for (const word of words) {
    let node = root;
    for (const letter of word) {
      if (!node.has(letter)) node.set(letter, new Map());
      node = node.get(letter);
    }
    node.word = word;
  }
  const found = new Set();
  const used = new Set();
  const walk = (y, x, node) => {
    const next = node.get(grid[y]?.[x]);
    const key = `${y},${x}`;
    if (!next || used.has(key)) return;
    if (next.word !== undefined) {
      found.add(next.word);
      next.word = undefined;
    }
    used.add(key);
    walk(y + 1, x, next);
    walk(y - 1, x, next);
    walk(y, x + 1, next);
    walk(y, x - 1, next);
    used.delete(key);
    // A branch with nothing left to find is cut off, so it is not walked again.
    if (!next.size && next.word === undefined) node.delete(grid[y][x]);
  };
  for (let y = 0; y < grid.length; y += 1) for (let x = 0; x < grid[y].length; x += 1) walk(y, x, root);
  return [...new Set(words.filter((word) => found.has(word)))];
}
```

</details>

</div>
