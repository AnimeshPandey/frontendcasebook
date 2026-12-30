---
title: "String matching: find every match without starting over"
description: "Find every match of a pattern while reading the text once. Predict, trace, then write it in your browser."
order: 31
checked: 2026-12-30
lesson: string-matching
sources:
  - name: "NIST Dictionary of Algorithms: Knuth-Morris-Pratt"
    url: https://xlinux.nist.gov/dads/HTML/knuthMorrisPratt.html
  - name: "NIST Dictionary of Algorithms: Karp-Rabin"
    url: https://xlinux.nist.gov/dads/HTML/karpRabin.html
  - name: "NIST Dictionary of Algorithms: Aho-Corasick"
    url: https://xlinux.nist.gov/dads/HTML/ahoCorasick.html
  - name: "V8 source: string search"
    url: https://github.com/v8/v8/blob/main/src/strings/string-search.h
  - name: "RE2: linear time matching"
    url: https://github.com/google/re2
  - name: "Cloudflare: details of the outage on 2 July 2019"
    url: https://blog.cloudflare.com/details-of-the-cloudflare-outage-on-july-2-2019/
related:
  - dsa/sliding-window
  - dsa/trie
  - coding/stream-parser-round
---

## In brief

An upload service rejected files that held a marker string. It tried the marker at every position of the file and started the comparison over each time. One customer file was a long run of the same byte, the marker began with the same run, and the worker stayed busy until it was killed. The service and the file are made up.

```js
function findAll(text, pattern) {
  const found = [];
  if (pattern.length === 0) return found;
  for (let start = 0; start + pattern.length <= text.length; start += 1) {
    let n = 0;
    while (n < pattern.length && text[start + n] === pattern[n]) n += 1;
    if (n === pattern.length) found.push(start);
  }
  return found;
}
```

After each try it forgets what it has just read. A match that fails near its end has already told you what those characters were, so there is no need to read them again.

## How it works

Keep one number: how many characters of the pattern match, ending where you are in the text. Read the next character. If it fits, the number goes up by one. If it does not, fall back to the longest start of the pattern that is also the end of what matched, and try the character again. A table made from the pattern alone holds those fallback lengths. The text is read once, from left to right.

### Predict

This version remembers how many characters match, and sets that to 0 on any mismatch before reading the next one. The text is `aaab` and the pattern is `aab`. Does it return `[1]`, `[]` or `[0]`?

```js
function findAll(text, pattern) {
  const found = [];
  let matched = 0;
  for (let i = 0; i < text.length; i += 1) {
    matched = text[i] === pattern[matched] ? matched + 1 : 0;
    if (matched === pattern.length) {
      found.push(i - matched + 1);
      matched = 0;
    }
  }
  return found;
}
```

<div class="lesson-step" data-step="predict"></div>

<details>
<summary>Answer</summary>

It returns []. At the third a, the two characters matched so far are dropped, although the last of them and this one can still begin a match. A mismatch should keep as much as is still good.

</details>

### Trace it

The pattern is `aabaaab`. Its first character has length 0. For each later character, say how many times the length fell back and what length is kept.

<div class="lesson-step" data-step="trace"></div>

<details>
<summary>The whole table</summary>

| Character | Times it fell back | Length kept |
|---|---|---|
| 2, a | 0 | 1 |
| 3, b | 1 | 0 |
| 4, a | 0 | 1 |
| 5, a | 0 | 2 |
| 6, a | 1 | 2 |
| 7, b | 0 | 3 |

</details>

### Read a solution

The helper `step` is used twice: first on the pattern itself to build the table, then on the text.

```js
function findAll(text, pattern) {
  const found = [];
  if (pattern.length === 0) return found;
  const border = [0];
  const step = (char, matched) => {
    while (matched > 0 && char !== pattern[matched]) matched = border[matched - 1];
    return char === pattern[matched] ? matched + 1 : 0;
  };
  for (let i = 1, length = 0; i < pattern.length; i += 1) {
    length = step(pattern[i], length);
    border.push(length);
  }
  for (let i = 0, matched = 0; i < text.length; i += 1) {
    matched = step(text[i], matched);
    if (matched === pattern.length) found.push(i - matched + 1);
  }
  return found;
}
```

### Put it in order

<div class="lesson-step" data-step="order"></div>

The lines are those of the solution above, mixed with two that look right and are not.

<div class="lesson-static">

```text
border.push(length);
const border = [0];
const found = [];
const step = (char, matched) => {
for (let i = 0, matched = 0; i < text.length; i += 1) {
for (let i = 1, length = 0; i < pattern.length; i += 1) {
function findAll(text, pattern) {
if (matched === pattern.length) found.push(i - matched + 1);
if (matched === pattern.length) found.push(i - matched);
if (pattern.length === 0) return found;
length = step(pattern[i], length);
matched = step(text[i], matched);
return char === pattern[matched] ? matched + 1 : 0;
return found;
while (matched > 0 && char !== pattern[matched]) matched = 0;
while (matched > 0 && char !== pattern[matched]) matched = border[matched - 1];
}
}
}
};
```

</div>

### Why it works

At each position the number is the longest start of the pattern that ends there. When the next character does not fit, a shorter start can only survive if it is also the end of the longer one, and the table lists exactly those, longest first. So nothing that could still match is skipped. The number goes up at most once for each character and every fall takes it down, so all the falls together cannot outnumber the characters. That is why the loop inside a loop is still linear.

### Mistakes that look right

| The change | Call | Should give | Gives |
|---|---|---|---|
| Falls back to nothing | `findAll("aaa", "aa")` | `[0,1]` | `[0]` |
| Falls back only once | `findAll("abaaba", "aba")` | `[0,3]` | `[0]` |
| The table starts at the first character | `findAll("abb", "ab")` | `[0]` | `[0,1]` |
| The start position is off by one | `findAll("aa", "aa")` | `[0]` | `[-1]` |

### What it costs

Time in proportion to the text plus the pattern, and one number of memory for each character of the pattern.

The text is all one letter. The pattern is a tenth as long and fails on its last character. Each number is how many characters were read.

| Characters | Keeping the match | Starting over |
|---|---|---|
| 1,000 | 4,296 | 181,800 |
| 2,000 | 8,596 | 723,600 |
| 4,000 | 17,196 | 2,887,200 |

## Where it breaks in production

- **Do not assume the built in search is linear.** V8, the engine in Node and Chrome, picks a starting method by the length of the pattern, and can switch to a Boyer-Moore variant part way through when a search does too much work. It is very fast on ordinary text. If both the text and the pattern come from strangers, measure the bad case.
- **Regular expressions can backtrack for a very long time.** In July 2019 one rule that backtracked heavily used up the CPU of the machines serving Cloudflare’s traffic. For patterns from users, use an engine that promises linear time, such as RE2.
- **A match can cross two chunks.** A stream arrives in pieces. Keep the matched length between chunks, and nothing is missed.
- **Characters are not what they look like.** An accented letter can be one code point or two. Normalise both sides the same way before comparing, and decide what ignoring case means for your languages.

## Trade-offs

| Way | Extra memory | Good for |
|---|---|---|
| `indexOf` and `includes` | None to manage | One pattern, ordinary text |
| Fallback table (Knuth-Morris-Pratt) | One number a pattern character | A promise of linear time, or text in pieces |
| Rolling hash (Karp-Rabin) | A hash, or one for each pattern | Comparing many pieces of one length |
| One tree of words (Aho-Corasick) | The tree | Many patterns in one pass |
| An index built in advance | Much more | Many searches over the same text |

### If the question changes

| If you are asked for | Change | Call | Gives |
|---|---|---|---|
| Only how many matches | Return the count | `findAll("aaaa", "aa")` | `3` |
| Only the first | Return as soon as one is found | `findAll("hello", "l")` | `2` |
| Matches that do not overlap | Set the length to 0 after a match | `findAll("aaaa", "aa")` | `[0,2]` |

### When to use something else

- One search of a short string: call `includes`.
- Many patterns at once: build one tree of them.
- The pattern has choices or repeats: use a regular expression, with care for who writes it.
- People search words and expect ranking: use a search index.

## Interview questions

### When is trying every position good enough? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** When the pattern is short or the first characters usually differ, most tries fail at once, so the cost is close to one pass. It gets bad when long partial matches are common, such as repeated bytes, and then it is the length of the text times the length of the pattern. If an attacker can choose both, I plan for that case.

**Follow-ups**

- Give an input that makes it slow.
- What would you call in JavaScript?

**Red flags**

- Says it is always too slow.
- Cannot name a bad input.

</details>

### Explain the fallback table, and why the search is linear. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** For each prefix of the pattern, the table holds the length of the longest shorter prefix that it also ends with. On a mismatch that is the longest match that can still be going on, so I continue from there without moving back in the text. The matched length rises by at most one for each character and each fall lowers it, so the falls are bounded by the rises.

**Follow-ups**

- Build the table for `aabaaab`.
- How would you use it to find the period of a string?

**Red flags**

- Says two nested loops must be quadratic.
- Moves back in the text after a mismatch.

</details>

### Check every message against thousands of banned phrases. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Searching once for each phrase reads the message thousands of times. I build one tree of all the phrases with fallback links, and read the message once; the cost is its length plus the matches. The tree is built when the list changes and shared, read only, by the workers. I normalise case and accents the same way on both sides, and I say that this finds exact phrases only, so it is a first filter.

**Follow-ups**

- The list changes every minute.
- A phrase must match whole words only.

**Red flags**

- One regular expression joined from every phrase, with nothing escaped.
- Promises that it stops abuse.

</details>

### Users may save their own patterns, run against every event. What do you allow? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Not an engine that can backtrack without limit, because one pattern and one event can then take a core for a very long time. I offer fixed strings, or regular expressions on a linear time engine, with limits on pattern length, number of patterns and input size. Matching runs apart from request handling with a time budget, and a pattern that keeps exceeding it is turned off and reported to its owner.

**Follow-ups**

- What does a linear time engine give up?
- How do you roll out a new engine safely?

**Red flags**

- Runs user patterns on the request thread.
- Relies on reviewing patterns by eye.

</details>

## Practise

**Exercise.** Write `findAll(text, pattern)`, returning every position where the pattern starts. The last test is large enough to stop a version that starts over.

Then write `repeatUnit(text)`: return the shortest piece which, written over and over, gives the whole text.

<div class="lesson-step" data-step="write"></div>

<div class="lesson-step" data-step="twist"></div>

**Expected result.** Every test passes in both boxes.

The same idea, keeping what is still good after a mismatch, finds markers in a stream that arrives in pieces and searches logs for fixed strings.

### Further problems

Five more on the same pattern, from a first interview to a staff one. Open one and write it in your browser.

<div class="lesson-step" data-step="ladder"></div>

<div class="lesson-static">

#### Find the first match by hand (junior)

Return the first position where word starts in text, or -1, without using indexOf or includes. An empty word is found at 0.

<details>
<summary>One solution</summary>

```js
function firstIndex(text, word) {
  for (let start = 0; start + word.length <= text.length; start += 1) {
    let n = 0;
    while (n < word.length && text[start + n] === word[n]) n += 1;
    if (n === word.length) return start;
  }
  return -1;
}
```

</details>

#### Is one string a rotation of another (mid)

Say whether b is a rotation of a: a cut in one place, with the two pieces swapped. cdeab is a rotation of abcde.

<details>
<summary>One solution</summary>

```js
function isRotation(a, b) {
  // a written twice holds every rotation of a.
  return a.length === b.length && (a + a).includes(b);
}
```

</details>

#### The first chunk seen twice (mid)

Read text from left to right in chunks of k characters, one starting at every position, and return the first chunk that has been seen before, or null. k is at least 1.

<details>
<summary>One solution</summary>

```js
function repeatedChunk(text, k) {
  const seen = new Set();
  for (let i = 0; i + k <= text.length; i += 1) {
    const chunk = text.slice(i, i + k);
    if (seen.has(chunk)) return chunk;
    seen.add(chunk);
  }
  return null;
}
```

</details>

#### Make a palindrome by adding to the front (senior)

Add as few characters as possible to the front of text so that it reads the same in both directions, and return the result. An emoji counts as one character.

<details>
<summary>One solution</summary>

```js
function makePalindrome(text) {
  const chars = [...text];
  // null matches nothing in the text, so a border cannot cross it.
  const joined = [...chars, null, ...[...chars].reverse()];
  const border = [0];
  for (let i = 1, length = 0; i < joined.length; i += 1) {
    while (length > 0 && joined[i] !== joined[length]) length = border[length - 1];
    if (joined[i] === joined[length]) length += 1;
    border.push(length);
  }
  // The longest start of the text that is also the end of its reverse.
  const keep = border[border.length - 1];
  return chars.slice(keep).reverse().join('') + text;
}
```

</details>

#### Search for many words in one pass (staff)

words are different, non-empty strings. Positions are counted as text.length counts them. Return a [start, word] pair for every place where one of them occurs in text, ordered by where the match ends, and the longer word first when two end together. Read the text once, however many words there are.

<details>
<summary>One solution</summary>

```js
function findWords(text, words) {
  const make = (fail) => ({ next: new Map(), fail, word: null, also: null });
  const root = make(null);
  for (const word of words) {
    let node = root;
    for (const char of word.split('')) {
      if (!node.next.has(char)) node.next.set(char, make(root));
      node = node.next.get(char);
    }
    node.word = word;
  }
  // Shallow nodes first, so that a node’s way back is ready before it is needed.
  const queue = [...root.next.values()];
  for (let at = 0; at < queue.length; at += 1) {
    for (const [char, child] of queue[at].next) {
      let back = queue[at].fail;
      while (back && !back.next.has(char)) back = back.fail;
      child.fail = back ? back.next.get(char) : root;
      // The nearest shorter word that ends here too.
      child.also = child.fail.word === null ? child.fail.also : child.fail;
      queue.push(child);
    }
  }
  const found = [];
  let node = root;
  for (let end = 1; end <= text.length; end += 1) {
    const char = text[end - 1];
    while (node !== root && !node.next.has(char)) node = node.fail;
    node = node.next.get(char) ?? root;
    for (let hit = node.word === null ? node.also : node; hit; hit = hit.also) {
      found.push([end - hit.word.length, hit.word]);
    }
  }
  return found;
}
```

</details>

</div>
