---
title: "Design search suggestions"
description: "Suggest as the user types: prefix lookup, precomputed top results, updates that go stale, ranking, typos, caching and abuse."
order: 11
checked: 2026-12-28
sources:
  - name: "Elasticsearch: search as you type"
    url: https://www.elastic.co/docs/reference/elasticsearch/mapping-reference/search-as-you-type
  - name: "Redis: ZRANGE"
    url: https://redis.io/docs/latest/commands/zrange/
related:
  - system-design/url-shortener
  - system-design/news-feed
  - backend/search
  - backend/caching-and-stampedes
---

## In brief

Each key press asks for the best few matches of a prefix, and the answer must arrive before the next key. The usual design computes the best results for each prefix ahead of time, serves them from memory and caches them. The hard part is keeping them right as popularity changes.

## How it works

- **Ask the scale.** How many terms, how many searches a day, how fresh must suggestions be, which languages.
- **Look up by prefix.** A trie, a sorted list searched by range, or a search engine field made for it. Redis can return a lexicographic range of a sorted set whose members share one score.
- **Precompute the top few** for each prefix, so a request is one lookup.
- **Build offline.** Count queries from logs, build a new index, then switch to it. Add a small fast path for things that are suddenly popular.
- **Cache close to users.** Short prefixes are few and very common.
- **Spare the server.** The client waits briefly between keys, cancels stale requests and ignores late answers.
- **Filter.** Remove offensive, private and rare personal queries before they can be suggested.

Save this as `typeahead.mjs`.

```js
// Suggestions by prefix: keep the best three for every prefix, and see where that goes wrong.
const counts = new Map([['react', 90], ['react hooks', 70], ['react native', 60], ['redux', 50], ['remix', 10]]);
const best = (terms) => [...terms].sort((a, b) => counts.get(b) - counts.get(a)).slice(0, 3);
const scan = (prefix) => best([...counts.keys()].filter((term) => term.startsWith(prefix)));

const index = new Map();
function add(term) {
  for (let i = 1; i <= term.length; i++) {
    const prefix = term.slice(0, i);
    const list = new Set(index.get(prefix)).add(term);
    index.set(prefix, best(list));
  }
}
for (const term of counts.keys()) add(term);
const show = (label, terms) => console.log(label.padEnd(22), terms.join(', '));

show('start', index.get('re'));
counts.set('remix', 100);
add('remix');
show('remix jumps', index.get('re'));
counts.set('remix', 1);
add('remix');
show('remix falls, index', index.get('re'));
show('remix falls, truth', scan('re'));
```

It prints:

```text
start                  react, react hooks, react native
remix jumps            remix, react, react hooks
remix falls, index     react, react hooks, remix
remix falls, truth     react, react hooks, react native
```



## Where it breaks in production

- **Updating a stored top list in place.** In the sample, when `remix` falls, the term it pushed out never returns.
- **Suggesting what one person typed.** Require a minimum number of different users.
- **Matching only the start** of the whole phrase, so "hooks" finds nothing.
- **Unicode.** Accents, case and scripts without spaces need normalising the same way at build and query time.
- **A hot short prefix** hitting one shard.
- **Suggestions that ignore permissions** in a private product.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Scan at query time | Always current | Too slow for large sets |
| Precomputed top lists | One lookup | Rebuilds, and staleness |
| Store more than you show | Survives some changes | Memory |
| Search engine field | Infix matches, analysis | A cluster to run, index size |

## Interview questions

### Design autocomplete for a search box. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Clarify size, latency and freshness. Serve precomputed top results per prefix from memory, build them from query logs, cache short prefixes, and handle the client side with a short delay, cancellation and ordering. State what happens to a new trend and to an offensive term.

**Follow-ups**

- How do you shard?
- How fresh is it?

**Red flags**

- A database LIKE query with no thought for scale
- No mention of the client

</details>

### A term is trending and must appear within a minute. How? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Keep the big index rebuilt on a schedule and add a small live layer that counts recent queries over a window, then merge the two at serving time. Guard it against manipulation, since it is easier to game.

**Follow-ups**

- How do you stop abuse?
- How does the term leave again?

**Red flags**

- Rebuilding everything every minute
- No decay

</details>

### How would you support typos? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Match within a small edit distance for longer prefixes, using n-gram or automaton based indexes, and rank exact prefix matches first. Measure whether it helps: fuzzy matches on two letters are noise.

**Follow-ups**

- What does it cost?
- How do you evaluate ranking?

**Red flags**

- Comparing against every term
- No ranking difference between exact and fuzzy

</details>

## Practise

**Exercise.** In `typeahead.mjs`, replace `const list = new Set(index.get(prefix)).add(term);` with `const list = [...counts.keys()].filter((t) => t.startsWith(prefix));`.

**Expected result.** The "remix falls, index" line matches the truth. The list is now right and each update scans every term, which is the trade you have to talk about.
