---
title: "Hybrid search and reranking"
description: "Why meaning search misses exact codes, how to merge keyword and vector results, when to add a reranker and how to measure it."
order: 34
checked: 2026-12-28
sources:
  - name: "Elasticsearch: reciprocal rank fusion"
    url: https://www.elastic.co/docs/reference/elasticsearch/rest-apis/reciprocal-rank-fusion
  - name: "Cohere: rerank"
    url: https://docs.cohere.com/docs/rerank-overview
related:
  - ai/rag-pipeline
  - ai/embeddings-and-vector-search
  - backend/search
  - ai/evals
---

## In brief

Vector search finds text with a close meaning and can miss an exact error code or product name. Keyword search does the opposite. Run both, merge the two lists, and if the order still matters, let a slower model reorder the few results you kept.

## How it works

1. **Two retrievers.** Keyword search and vector search, each returning its best results.
2. **Merge by rank.** Their scores are on different scales. Reciprocal rank fusion ignores the scores and adds `1 / (k + rank)` for each list a document appears in. Elastic notes that it needs no tuning to work well across unrelated signals.
3. **Filter first.** Apply permissions and tenant in each retriever, not after merging.
4. **Rerank.** A reranking model reads the query with each candidate and orders them by relevance. Use it on tens of results, not on the corpus.
5. **Cut.** Pass only the top few to the model.

Save this as `fuse.mjs`.

```js
// Reciprocal rank fusion: add 1 / (k + rank) for each list a document is in.
const byWords = ['error-E42', 'install', 'billing'];
const byMeaning = ['troubleshooting', 'install', 'error-E42'];

function fuse(lists, k = 60) {
  const scores = new Map();
  for (const list of lists) {
    list.forEach((doc, i) => scores.set(doc, (scores.get(doc) ?? 0) + 1 / (k + i + 1)));
  }
  return [...scores].sort((a, b) => b[1] - a[1]).map(([doc, score]) => `${doc} ${score.toFixed(4)}`);
}

console.log(fuse([byWords, byMeaning]).join('\n'));
```

It prints:

```text
error-E42 0.0323
install 0.0323
troubleshooting 0.0164
billing 0.0159
```

`error-E42` and `install` are nearly tied: one is first in one list and third in the other, the other is second in both.

## Where it breaks in production

- **Adding raw scores.** One retriever's scale swamps the other.
- **Too few candidates.** A reranker cannot bring back what was never retrieved.
- **Latency.** Two searches and a rerank on every question. Run the searches together.
- **Filtering after the top results.** The allowed documents were cut before the filter ran.
- **No labelled questions.** Every change then looks like an improvement.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Vector only | Simple, handles paraphrase | Misses codes and rare names |
| Keyword only | Exact and cheap | Misses different wording |
| Both, merged by rank | Covers both with little tuning | Two indexes to keep current |
| Plus reranking | Better order at the top | Extra call, time and money |

## Interview questions

### Give a query that vector search handles badly. (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** An exact identifier, such as an error code or a part number, where the meaning is in the characters.

**Follow-ups**

- What would you add?

**Red flags**

- Saying a bigger embedding model fixes it

</details>

### How do you combine two result lists? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** By rank, for example reciprocal rank fusion, because the scores are not comparable.

**Follow-ups**

- What does k change?

**Red flags**

- Adding the two scores

</details>

### When is a reranker worth it? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** When the right passage is usually in the candidates but not at the top. Measure recall of the candidates first, then the position of the answer with and without it.

**Follow-ups**

- What if recall is the problem?

**Red flags**

- Adding it with nothing to compare

</details>

### Search quality dropped after a release. How do you find out where? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Test each stage on a fixed set: retrieval recall for each retriever, the merge, then the rerank order, then the answer. The stage that changed is the place.

**Follow-ups**

- What do you log per request?

**Red flags**

- Changing the prompt first

</details>

## Practise

**Exercise.** In `fuse.mjs`, set the default `k` to 1. Predict the order and which gap grows.

**Expected result.** The order stays `error-E42`, `install`, `troubleshooting`, `billing`, with scores 0.7500, 0.6667, 0.5000 and 0.2500. A small `k` gives the first places far more weight.
