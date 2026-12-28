---
title: "Full text search and ranking"
description: "How words become an index, how results are ordered and why a search finds nothing. With SQLite, permissions and a way to measure quality."
order: 37
checked: 2026-12-28
sources:
  - name: "SQLite: FTS5"
    url: https://www.sqlite.org/fts5.html
  - name: "PostgreSQL: full text search, introduction"
    url: https://www.postgresql.org/docs/current/textsearch-intro.html
related:
  - ai/embeddings-and-vector-search
  - ai/rag-pipeline
  - backend/webhooks-and-outbox
---

## In brief

A search engine does not scan text for your characters. It breaks documents into words, normalises them and keeps an index from each word to the documents that hold it. Then it ranks. Most complaints come from those two steps: the word was not normalised the way the user expects, or the right document ranked low.

## How it works

- **Tokenise and normalise.** Text becomes words. Case is folded and, with a stemmer, "refunding" and "refunds" become the same root. PostgreSQL calls the results lexemes and can drop stop words.
- **Index.** For each root, the list of documents that contain it.
- **Match.** Words, phrases in quotes, AND, OR.
- **Rank.** BM25 is the usual formula. A word counts more when it is rare across documents, extra repeats count for less and less, and long documents are adjusted for. In SQLite's FTS5, a better match has a numerically lower score.
- **Weight fields.** A match in a title can count more than one in the body. The sample gives the title five times the weight.

Save this as `search.mjs`.

```js
import { DatabaseSync } from 'node:sqlite';

const db = new DatabaseSync(':memory:');
db.exec(`CREATE VIRTUAL TABLE docs USING fts5(title, body, tokenize = 'porter')`);
const add = db.prepare('INSERT INTO docs (title, body) VALUES (?, ?)');
add.run('Refunds', 'A refund is paid to the original card. Refunds take a few days.');
add.run('Shipping', 'We ship on weekdays. A delayed parcel can be refunded on request.');
add.run('Returns', 'Send the item back first. Then we start the refund.');
add.run('Error E-4411', 'The payment was declined by the bank.');

const search = db.prepare(`
  SELECT title, round(bm25(docs, 5.0, 1.0), 2) AS score
  FROM docs WHERE docs MATCH ? ORDER BY bm25(docs, 5.0, 1.0)`);

for (const query of ['refunding', '"E-4411"', 'money back']) {
  const titles = search.all(query).map((row) => row.title);
  console.log(`${query} -> ${titles.join(', ') || 'nothing'}`);
}
```

It prints:

```text
refunding -> Refunds, Returns, Shipping
"E-4411" -> Error E-4411
money back -> nothing
```

Stemming found all three documents for "refunding". Shared words were still needed: "money back" found none.

## Where it breaks in production

- **The query language leaks.** In the sample, searching `E-4411` without quotes is an error, because FTS5 reads the hyphen as syntax. Quote or escape what users type, and test with punctuation.
- **No shared word.** "money back" finds nothing above, though three documents are about refunds. Add synonyms, or add [vector search](/guides/ai/embeddings-and-vector-search/) beside it.
- **Permissions filtered afterwards.** Fetching ten results and then removing the forbidden ones can leave none. Filter inside the query.
- **A stale index.** The document changed and the index did not. Update it through the [outbox](/guides/backend/webhooks-and-outbox/) or in the same transaction, and watch the lag.
- **One language assumed.** The porter stemmer is designed for English.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| `LIKE '%word%'` | No extra structure | No ranking, no word forms, slow on large tables |
| Full text index in your database | One system, updates with your data | Fewer ranking and language tools |
| Separate search service | Scaling, ranking and analysis tools | Keeping two copies in step |
| Vector search added | Finds meaning without shared words | Cost, and poor on exact codes |

## Interview questions

### Why is LIKE with a wildcard not a search? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** It matches characters, so it misses other forms of a word, cannot rank, and with a leading wildcard an ordinary index does not help.

**Follow-ups**

- When is it good enough?

**Red flags**

- Saying it is the same but slower.

</details>

### A user types "refunding" and the page says "refunds". What makes it match? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Both are normalised to the same root when the document is indexed and when the query is read, by the same rules.

**Follow-ups**

- What goes wrong with a code such as E-4411?

**Red flags**

- Listing every form by hand in the query.

</details>

### Design search over documents with per user access. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Store who may see each document with the index and filter in the query. Update it when access changes, through an outbox, and decide how long stale access is acceptable. Never leave filtering to the client.

**Follow-ups**

- Access changes for a group of thousands.

**Red flags**

- Filtering the page of results after ranking.

</details>

### The team says search is bad. What do you do? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Make it measurable. Log queries, the share with no results and what people open. Collect a set of real queries with the documents that should appear, and compare every change against it before shipping.

**Follow-ups**

- Which fix would you try first?

**Red flags**

- Swapping the engine before reading any query.

</details>

## Practise

**Exercise.** In `search.mjs`, make a search for "money back" find the refund documents by rewriting the query to `refund OR "money back"`. Then search for `E-4411` without the inner quotes.

**Expected result.** The rewritten query lists Refunds, Returns and Shipping. The unquoted code fails with an error about a column named 4411.
