---
title: "Embeddings and vector search"
description: "How similarity search works, why an index can miss the right answer, and what filtering does to it."
order: 20
checked: 2026-12-28
sources:
  - name: "pgvector: README"
    url: https://github.com/pgvector/pgvector
  - name: "Malkov and Yashunin: HNSW graphs"
    url: https://arxiv.org/abs/1603.09320
  - name: "Cormack, Clarke and Buettcher: Reciprocal rank fusion"
    url: https://plg.uwaterloo.ca/~gvcormac/cormacksigir09-rrf.pdf
related:
  - ai/rag-pipeline
  - ai/evals
  - backend/indexes-and-query-plans
---

## In brief

An embedding model turns a piece of text into a list of numbers, so that texts with similar meaning land close together. Search then becomes: embed the question and find the nearest stored vectors. It can find a page titled "Refunds" for "how do I get my money back", which word matching would miss.

It is approximate twice over. The model captures only some of the meaning, and the index that makes search fast does not look at everything.

## How it works

Closeness is usually cosine similarity, which compares direction and ignores length. Comparing a query with every vector is exact and fine for small sets. For large ones you build an approximate index.

- **IVFFlat** puts vectors into lists around centre points and searches only the lists nearest the query. More probes, better recall, slower.
- **HNSW** links each vector to near neighbours in layers and walks the graph. pgvector says it gives a better trade between speed and recall than IVFFlat, and takes longer to build and more memory.

**Recall** here means the share of the true nearest neighbours that the index returned. You can measure it by running the exact search on a sample of queries.

Save this as `search.mjs`.

```js
// A toy index with the shape of IVFFlat: vectors in lists, and only the nearest lists are searched.
let seed = 7;
const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const point = () => Array.from({ length: 8 }, () => random() * 2 - 1);

const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
export const cosine = (a, b) => dot(a, b) / Math.sqrt(dot(a, a) * dot(b, b));
const nearest = (items, query, k) =>
  [...items].sort((a, b) => cosine(b.vector, query) - cosine(a.vector, query)).slice(0, k);

const docs = Array.from({ length: 2000 }, (_, id) => ({ id, vector: point(), tenant: id % 20 }));
const lists = docs.slice(0, 40).map((doc) => ({ vector: doc.vector, items: [] }));
for (const doc of docs) nearest(lists, doc.vector, 1)[0].items.push(doc);

export function approximate(query, k, probes) {
  const searched = nearest(lists, query, probes);
  return nearest(searched.flatMap((list) => list.items), query, k);
}

const queries = Array.from({ length: 50 }, point);
const recall = (probes) => {
  let found = 0;
  for (const query of queries) {
    const truth = new Set(nearest(docs, query, 10).map((doc) => doc.id));
    found += approximate(query, 10, probes).filter((doc) => truth.has(doc.id)).length;
  }
  return found / (queries.length * 10);
};
for (const probes of [1, 4, 10, 40]) console.log(`probes ${String(probes).padStart(2)}  recall@10 ${recall(probes).toFixed(2)}`);

// Filtering after the search: ask for 10, keep one tenant's, and count what is left.
const after = approximate(queries[0], 10, 4).filter((doc) => doc.tenant === 3).length;
const before = nearest(docs.filter((doc) => doc.tenant === 3), queries[0], 10).length;
console.log(`filter after the search: ${after} of 10`);
console.log(`filter before the search: ${before} of 10`);

// Reciprocal rank fusion: merge two rankings by position, not by score.
export function fuse(rankings, k = 60) {
  const scores = new Map();
  for (const ranking of rankings) ranking.forEach((id, i) => scores.set(id, (scores.get(id) ?? 0) + 1 / (k + i + 1)));
  return [...scores].sort((a, b) => b[1] - a[1]).map(([id]) => id);
}
console.log("fused", fuse([["pricing", "refunds", "E-1042"], ["E-1042", "pricing", "shipping"]]).join(", "));
```

It prints:

```text
probes  1  recall@10 0.44
probes  4  recall@10 0.82
probes 10  recall@10 0.98
probes 40  recall@10 1.00
filter after the search: 0 of 10
filter before the search: 10 of 10
fused pricing, E-1042, refunds, shipping
```

The vectors are random, so the recall figures describe this toy and nothing else. The shape is what carries over: searching more lists finds more, and costs more.

## Where it breaks in production

- **A filtered query returns too little.** With an approximate index, rows that fail your `WHERE` clause can be thrown away after the index has picked its candidates. The sample keeps ten candidates and then filters, and one tenant gets 0 of 10. In pgvector, filter first with an ordinary index when the filter is selective, or partition by the filter. Iterative index scans keep looking, up to a limit. pgvector 1.0 turns them on by default for HNSW. Earlier versions, and IVFFlat, need a setting.
- **Tenants mixed in one index.** A missing filter shows one customer another's text. Treat it like any tenant query.
- **A new embedding model.** Vectors from different models cannot be compared. Store the model name with each vector, and plan to embed everything again.
- **Exact strings.** Error codes, part numbers and names embed poorly. Add keyword search and merge the two rankings.
- **Deleted documents still answer.** The source was removed and its chunks were not.
- **Recall is never measured.** Answers get worse as data grows and nothing alerts, because the query still returns ten rows.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Exact search | Perfect recall, no index to tune | Time grows with every row |
| HNSW | Good recall at speed, can be built on an empty table | Memory and build time |
| IVFFlat | Smaller and quicker to build | Needs data first, and recall drops if the lists no longer fit it |
| Vectors inside your database | One transaction and one set of permissions with the source rows | Competes with your other queries |
| A separate vector store | Scales by itself | Has to be kept in step, including deletes |
| Hybrid search | Finds exact terms and meaning | Two searches and a merge |

## Interview questions

### What is an embedding, in terms a product manager would follow? (junior)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A way to place texts on a map so that similar meanings are close together. To search, we put the question on the map and look at what is nearby. It finds paraphrases, and it can be confidently wrong.

**Follow-ups**
- What would it handle badly?

**Red flags**
- Saying the model understands the documents.

</details>

### Search quality is poor for product codes. Why, and what do you do? (mid)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Codes carry little meaning for an embedding model, so similar looking codes and unrelated text score close. I add full text or keyword search and fuse the two rankings, for example with reciprocal rank fusion, which uses positions and so does not need comparable scores.

**Follow-ups**
- Why not add the two scores?
- How would you show it got better?

**Red flags**
- Replacing the embedding model as the first step, with no test set.

</details>

### Customers with little data get empty results. Explain it. (senior)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The index finds the nearest vectors overall and the tenant filter removes them afterwards, so a small tenant is left with few or none. I check the query plan, then filter first for selective tenants, partition by tenant, or let the index keep scanning until enough rows pass, and I add a test with a small tenant.

**Follow-ups**
- What does each option cost?
- How is this related to permissions?

**Red flags**
- Raising the limit until it seems fine.

</details>

### Design search over company documents where permissions change often. (staff)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** I ask about size, change rate, how fresh it must be and how permissions work. Permissions are checked at query time against the source of truth, not copied into the vectors and left. Changes flow through a queue, and deletes are handled from the start. Keyword and vector results are fused, then reranked if the evaluation shows it helps. I define an evaluation set and watch recall and empty results in production.

**Follow-ups**
- A person loses access. How long until search reflects it?
- How do you change the embedding model without downtime?

**Red flags**
- Filtering results in the application after the top ten.
- No plan for measuring quality.

</details>

## Practise

**Exercise.** Add `searchTenant(query, tenant, k)` to the sample. It starts with 4 probes and doubles them until it has `k` results for the tenant or has searched every list.

**Expected result.** It returns 10 results for tenant 3 on the first query, and they are all from tenant 3. With `k` of 200 it searches every list and returns 100, which is all the tenant has.
