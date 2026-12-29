---
title: "Retrieval that respects permissions"
description: "Search only what this user may read: why filtering after the search fails, what pgvector does with filters, and how to keep tenants apart."
order: 37
exercise: permission-aware-retrieval
checked: 2026-12-28
sources:
  - name: "pgvector: README"
    url: https://github.com/pgvector/pgvector
  - name: "PostgreSQL: row security policies"
    url: https://www.postgresql.org/docs/current/ddl-rowsecurity.html
  - name: "OWASP: vector and embedding weaknesses"
    url: https://genai.owasp.org/llmrisk/llm082025-vector-and-embedding-weaknesses/
related:
  - ai/rag-pipeline
  - ai/embeddings-and-vector-search
  - ai/hybrid-search-and-reranking
  - backend/authorization-and-multi-tenancy
  - ai/personal-data-in-ai-features
---

## In brief

Anything retrieval puts in the prompt, the model can repeat. So the permission check belongs inside the search, before the model sees a single passage. Asking the model to keep quiet about some passages is not a control.

## How it works

Store who may read each chunk next to its vector: the tenant, and the groups or users copied from the source system. At query time, take the identity from the session on your server, never from the prompt or from a tool argument, and search only the rows that identity may read.

The order matters. If you take the nearest few rows first and filter afterwards, the rows that survive can be too few, or none, even though readable matches exist further down.

Save this as `retrieve.mjs`.

```js
// Six documents, two tenants. Vectors are tiny and made up so the result is easy to follow.
const docs = [
  { id: 'a1', tenant: 'acme', roles: ['staff'], v: [0.9, 0.1], title: 'Acme holiday calendar' },
  { id: 'a2', tenant: 'acme', roles: ['finance'], v: [1.0, 0.0], title: 'Acme salary bands' },
  { id: 'g1', tenant: 'globex', roles: ['staff'], v: [0.99, 0.02], title: 'Globex holiday calendar' },
  { id: 'g2', tenant: 'globex', roles: ['staff'], v: [0.98, 0.05], title: 'Globex leave policy' },
  { id: 'g3', tenant: 'globex', roles: ['staff'], v: [0.97, 0.08], title: 'Globex travel policy' },
  { id: 'a3', tenant: 'acme', roles: ['staff'], v: [0.5, 0.5], title: 'Acme leave policy' },
];

const dot = (a, b) => a.reduce((sum, x, i) => sum + x * b[i], 0);
const cosine = (a, b) => dot(a, b) / Math.sqrt(dot(a, a) * dot(b, b));
const nearest = (rows, q, k) => [...rows].sort((x, y) => cosine(y.v, q) - cosine(x.v, q)).slice(0, k);
const allowed = (user) => (d) => d.tenant === user.tenant && d.roles.some((r) => user.roles.includes(r));

const user = { tenant: 'acme', roles: ['staff'] };
const q = [1, 0];
const show = (label, rows) => console.log(label.padEnd(14), rows.map((d) => d.id).join(' ') || '(nothing)');

show('no filter', nearest(docs, q, 3));
show('filter after', nearest(docs, q, 3).filter(allowed(user)));
show('filter first', nearest(docs.filter(allowed(user)), q, 3));
```

It prints:

```text
no filter      a2 g1 g2
filter after   (nothing)
filter first   a1 a3
```

Filtering after the search returned nothing, although this user has two readable documents.

## Where it breaks in production

- **The filter runs after an approximate index.** An approximate index looks at a limited set of candidates. pgvector documents iterative index scans, which keep scanning when a filter removes too many; check your version and whether they are on.
- **One index for every tenant.** The pgvector README says other tenants' vectors can then affect recall and speed for a tenant, and suggests list partitioning or separate tables for isolation.
- **Permissions drift.** Someone loses access in the source system, and your copy still allows it. Sync changes, set a limit on how old a permission may be, or check the source again for the final few results.
- **A cache keyed by the question alone.** The answer one person got is served to another. Put the permission scope in the key.
- **Row security that does not apply.** In PostgreSQL, superusers and roles with `BYPASSRLS` skip it, and table owners normally do too. Connect as a role that is none of these, and test that it is refused.
- **Leaks around the text.** Counts, titles in citations and "no access" messages can show that a document exists.

## Trade-offs

| Choice | Gives | Costs |
| --- | --- | --- |
| Filter column in one index | Simple, shared capacity | Recall can suffer for small tenants |
| Partition or table per tenant | Strong separation, easy deletion | Many objects to manage |
| Check the source at query time | Fresh permissions | Latency, and the source must be up |

The strictest design is not always the right one. A public help centre needs none of this, and a finance index may justify a separate store.

## Interview questions

### Why is filtering the results after the search a problem (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The search returns a fixed number of nearest rows before the filter knows anything about the user. Removing forbidden rows afterwards can leave none, although the user has matching documents. Filter inside the query and check how your index applies the filter, or keep separate indexes.

**Follow-ups**

- What does an approximate index change?
- How would you test this?

**Red flags**

- Telling the model to ignore documents the user may not see.
- Asking for more rows and hoping enough survive.

</details>

### A user says the assistant quoted a document they lost access to yesterday. What happened and what do you change (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The index holds a copy of permissions that had not been updated, or an answer or passage was cached without the permission scope. Find which from the trace, then sync revocations first, bound the staleness, key caches by scope and, for sensitive sources, verify access to the final passages at query time.

**Follow-ups**

- How stale is acceptable, and who decides?
- What do you tell the customer?

**Red flags**

- Rebuilding the index nightly and calling it fixed.
- No trace of which passages were used.

</details>

### How do you test that retrieval never crosses a permission boundary (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Seed documents for two tenants and two roles, including near identical ones, run queries as each user and assert that no forbidden id reaches the prompt. Include revoked access, cached answers and an injection that asks for other data. Run it in CI.

**Follow-ups**

- How do you catch a leak in production?

**Red flags**

- Testing only that the right answer appears.
- Reading a few answers by hand.

</details>

## Practise

**Exercise.** Run the sample, then add a `finance` role to the user. Then add twenty documents for the other tenant, each with the vector `[1, 0]`, and run it again.

**Expected result.** With the finance role, `a2` appears in both filtered searches. The twenty documents join the unfiltered results, filtered-after keeps only `a2`, and filter first still returns `a2 a1 a3`.

### Write it in the page

**Filter before you rank.** Write `searchAllowed(chunks, user, k)`. Each chunk is `{ id, score, tenant, allow, deny }`, and the user is `{ tenant, groups }`. A chunk can be read only in its own tenant, by someone in a group it allows and in none it denies. Return the ids of the `k` best readable chunks, highest score first.

<div class="lesson-step" data-step="write"></div>

<details>
<summary>A solution</summary>

```js
function searchAllowed(chunks, user, k) {
  const mine = new Set(user.groups);
  const held = (groups) => groups.some((group) => mine.has(group));
  return chunks
    // Permissions first. Cutting to k first can leave nothing.
    .filter((c) => c.tenant === user.tenant && held(c.allow) && !held(c.deny))
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .map((c) => c.id);
}
```

</details>
