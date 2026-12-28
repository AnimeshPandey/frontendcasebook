---
title: "Citations you can check"
description: "Make answers point at their sources: quotes verified in code, provider citations, what a matching quote does not prove, and how to show it."
order: 42
checked: 2026-12-28
sources:
  - name: "Claude API: citations"
    url: https://platform.claude.com/docs/en/build-with-claude/citations
  - name: "Claude API: search results"
    url: https://platform.claude.com/docs/en/build-with-claude/search-results
related:
  - ai/rag-pipeline
  - ai/chunking-documents
  - ai/output-guardrails
  - ai/evals
---

## In brief

A citation lets a person check an answer without trusting it. It only helps if the quoted words really are in the named source, and even then someone has to ask whether they support the claim.

## How it works

- **Number what you send.** Give each passage an id you control, and map ids back to documents on the server.
- **Use the provider's citations where they exist.** The Claude API can return citations that point into the documents you sent, with the quoted text. They are off until you enable them on the documents. Plain text and PDF documents are split into sentences, and custom content lets you choose the pieces yourself.
- **Cite your own search.** Search result blocks carry a source and title that come back in each citation, including results returned by your tools.
- **Verify what a model typed.** If you ask for quotes in the output yourself, check each one against the source in code, and refuse empty or tiny quotes.
- **Judge support separately.** A sample of answers, read by people or graded by a second model, checks that the quote backs the claim.
- **Show it.** Link to the passage, not the top of a long file, and open it for this user with their permissions.

Save this as `cite.mjs`.

```js
// Check that every quote a model gives is really in the source it names. Data is made up.
const sources = {
  policy: 'Refunds are paid within 14 days. Gift cards are not refundable.',
};
const answer = [
  { claim: 'Refunds take up to 14 days.', source: 'policy', quote: 'Refunds are paid within 14 days.' },
  { claim: 'Gift cards can be refunded.', source: 'policy', quote: 'Gift cards are not refundable.' },
  { claim: 'You keep the delivery fee.', source: 'policy', quote: 'Delivery fees are refunded in full.' },
  { claim: 'Returns are free.', source: 'faq', quote: 'Returns are free.' },
];

for (const { claim, source, quote } of answer) {
  // An empty or tiny quote matches almost anything, so it proves nothing.
  const start = Object.hasOwn(sources, source) && quote.trim().length >= 12 ? sources[source].indexOf(quote) : -1;
  const status = start < 0 ? 'NOT FOUND' : `found at ${start}-${start + quote.length}`;
  console.log(`${status.padEnd(15)} ${claim}`);
}
```

It prints:

```text
found at 0-32   Refunds take up to 14 days.
found at 33-63  Gift cards can be refunded.
NOT FOUND       You keep the delivery fee.
NOT FOUND       Returns are free.
```



## Where it breaks in production

- **A real quote for the wrong claim.** The second line of the sample passes, though the sentence says the opposite.
- **Exact matching that is too strict.** A changed capital, quote mark or line break fails a true quote. Normalise both sides the same way.
- **Offsets after normalising.** Positions in the cleaned text are not positions in the original.
- **Invented sources.** An id that you never sent must be rejected, as `faq` is.
- **Links that leak.** A title or snippet of a file the reader may not open.
- **Documents that moved on.** Store the version that was cited.
- **A feature clash.** On the Claude API, citations cannot be combined with structured outputs: the request is rejected.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Provider citations | Pointers into your own input, parsed for you | Tied to that API |
| Quotes checked by your code | Works with any model | You handle format and matching |
| Sentence pieces | Precise | A claim may need several |
| A second model judges support | Catches wrong pairings | Latency, cost and its own mistakes |

## Interview questions

### How do you stop a model inventing citations? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Only accept references to passages you sent in this request, and check that any quoted text appears in that passage. Provider citation features help because the pointer is produced against your input. Drop or flag claims that fail, and say that a source was not found.

**Follow-ups**

- What do you show when every check fails?
- Where does the check run?

**Red flags**

- Asking the model to be accurate
- Trusting any URL it writes

</details>

### Every citation checks out and users still report wrong answers. Why? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A matching quote shows the words exist, not that they support the claim. The answer may reverse a condition, miss an exception in the next sentence, or cite an outdated document. Sample answers for support, include the surrounding passage in review, and track document age.

**Follow-ups**

- How would you grade support at scale?
- What goes in the eval set?

**Red flags**

- Treating a matching string as proof
- No look at the source documents

</details>

### Design citations for an assistant over internal documents. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Retrieve with the user permissions, send passages with ids, return claims with references, verify on the server, and render links that are checked again when opened. Keep what was cited with versions for audit. Decide what the answer says when support is missing.

**Follow-ups**

- A document is deleted a week later. What happens to old answers?
- How do you stream citations?

**Red flags**

- Permission checks only at indexing
- No record of versions

</details>

## Practise

**Exercise.** In `cite.mjs`, change the first quote to start with a lower case `r`.

**Expected result.** The first line becomes NOT FOUND, although the claim is right. Then normalise case in both the quote and the source, and say why the second line still passes.
