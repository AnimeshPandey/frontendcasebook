---
title: "Tries: searching by prefix"
description: "Build a tree of prefixes: insert, lookup and count by prefix, why a word needs an end mark, Unicode and when a sorted list is better."
order: 19
checked: 2026-12-28
sources:
  - name: "NIST: trie"
    url: https://xlinux.nist.gov/dads/HTML/trie.html
  - name: "MDN: Map"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Map
related:
  - coding/top-k
  - coding/sliding-window
  - backend/search
---

## In brief

A trie shares the start of words. Looking up a prefix takes as many steps as the prefix is long, however many words are stored. It suits autocomplete, spell checks and routing by path.

## How it works

- **A node is a prefix.** Each edge adds one character.
- **Mark where words end.** `car` is a prefix of `cart` without being a word.
- **Keep a count below each node** so "how many start with this" is one walk.
- **Do not count a word twice.**
- **Iterate by code point** with `for of`, not by index. A joined emoji is still several code points.
- **Use a `Map`** for children, since any string is a safe key.
- **Compare with sorting.** A sorted array and binary search finds a prefix range with far less memory.

Save this as `trie.mjs`.

```js
// A trie: one node per prefix, with a count of the words below it.
function createTrie() {
  const node = () => ({ next: new Map(), end: false, below: 0 });
  const root = node();
  const walk = (text) => {
    let at = root;
    for (const ch of text) {
      at = at.next.get(ch);
      if (!at) return null;
    }
    return at;
  };
  return {
    add(word) {
      if (walk(word)?.end) return;
      let at = root;
      at.below++;
      for (const ch of word) {
        if (!at.next.has(ch)) at.next.set(ch, node());
        at = at.next.get(ch);
        at.below++;
      }
      at.end = true;
    },
    has: (word) => walk(word)?.end === true,
    startingWith: (prefix) => walk(prefix)?.below ?? 0,
  };
}

const trie = createTrie();
for (const word of ['cart', 'carbon', 'cat', 'cat', '🎉party']) trie.add(word);
console.log('starts with "car":', trie.startingWith('car'));
console.log('starts with "ca": ', trie.startingWith('ca'));
console.log('has "car":        ', trie.has('car'));
console.log('has "cat":        ', trie.has('cat'));
console.log('starts with "🎉": ', trie.startingWith('🎉'));
```

It prints:

```text
starts with "car": 2
starts with "ca":  3
has "car":         false
has "cat":         true
starts with "🎉":  1
```



## Where it breaks in production

- **No end mark,** so every prefix looks like a word.
- **A plain object for children** when a node key is a whole word or path segment, where `__proto__` behaves badly.
- **Memory.** One object per character adds up over millions of words.
- **Case and accents** treated as different letters by mistake.
- **Deletion** that leaves dead branches and wrong counts.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Trie | Cost depends on the prefix length | Memory |
| Sorted array and binary search | Compact | Slow to insert |
| Hash set of all prefixes | Simple lookups | Far more memory |
| Database prefix index | No code to keep | A round trip |

## Interview questions

### Implement insert, search and starts with. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Nodes with a map of children and an end flag. Walk or create per character. Search needs the flag, starts with only needs the node.

**Follow-ups**

- How do you delete?
- How do you list the matches?

**Red flags**

- Treating every node as a word
- Searching all words each time

</details>

### How would you return the three most popular completions? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Keep the best three at each node and update along the path on insert. Say what happens when a popularity falls: the list must be rebuilt from the children.

**Follow-ups**

- What does it cost in memory?
- How often do you rebuild?

**Red flags**

- Sorting every match on each key press
- Not seeing the falling case

</details>

### When would you not use a trie? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** When the set is fixed and fits a sorted array, when the database already indexes prefixes, or when matching in the middle of words matters.

**Follow-ups**

- What supports infix search?
- What about typos?

**Red flags**

- Using it for everything
- No mention of memory

</details>

## Practise

**Exercise.** In `trie.mjs`, change `has: (word) => walk(word)?.end === true` to `has: (word) => walk(word) !== null`.

**Expected result.** `has "car"` prints true although only `cart` and `carbon` were added.
