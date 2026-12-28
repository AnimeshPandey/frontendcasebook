---
title: "Chunk documents for retrieval"
description: "Split documents so search can find the answer: cut on structure, keep the heading path, mind sentence splitting, and measure instead of guessing a size."
order: 41
checked: 2026-12-28
sources:
  - name: "Anthropic: contextual retrieval"
    url: https://www.anthropic.com/engineering/contextual-retrieval
  - name: "MDN: Intl.Segmenter"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/Segmenter
related:
  - ai/rag-pipeline
  - ai/embeddings-and-vector-search
  - ai/hybrid-search-and-reranking
  - ai/permission-aware-retrieval
---

## In brief

Retrieval returns pieces of documents, so the pieces decide what the model can know. A piece that lost its heading, or ends half way through a rule, can be found and still mislead. Cut along the structure the author gave you, and check the result with real questions.

## How it works

- **Read the structure first.** Headings, lists, tables and code blocks mark what belongs together.
- **Cut at boundaries.** Fill a chunk with whole sentences or whole items until it is near the limit. `Intl.Segmenter` splits text into sentences for a given locale.
- **Keep the path.** "They get no paid leave" means nothing without "Leave > Contractors". Store the heading path with the chunk and include it in the text you index.
- **Keep the address.** Document id, version and position, so an answer can link to its source and a change can replace only what moved.
- **Add context if it pays.** Anthropic's contextual retrieval has a model write a short note about each chunk, placed before it in both the vector index and the keyword index. On its own test sets it reports 49% fewer failed retrievals, and 67% with reranking added. Your documents will differ.
- **Measure.** Keep real questions with the passage that answers each, and count how often it is in the top results.

Save this as `chunk.mjs`.

```js
// Split a document by headings and sentences, never in the middle of a sentence.
const doc = `# Leave
Staff get 20 days of paid leave. Unused days carry over once.
## Contractors
They get no paid leave. Ask your agency.`;

const sentences = (text) =>
  [...new Intl.Segmenter('en', { granularity: 'sentence' }).segment(text)].map((s) => s.segment.trim()).filter(Boolean);

function chunk(source, maxChars) {
  const chunks = [];
  const path = []; // open headings, outermost first
  let body = [];
  const flush = () => {
    if (body.length) chunks.push({ context: path.map((h) => h.title).join(' > '), text: body.join(' ') });
    body = [];
  };
  for (const line of source.split('\n')) {
    const heading = line.match(/^(#+)\s+(.*)/);
    if (heading) {
      flush();
      const level = heading[1].length;
      while (path.length && path.at(-1).level >= level) path.pop();
      path.push({ level, title: heading[2] });
      continue;
    }
    for (const sentence of sentences(line)) {
      if (body.length && [...body, sentence].join(' ').length > maxChars) flush();
      body.push(sentence);
    }
  }
  flush();
  return chunks;
}

for (const c of chunk(doc, 60)) console.log(`[${c.context}] ${c.text}`);
```

It prints:

```text
[Leave] Staff get 20 days of paid leave.
[Leave] Unused days carry over once.
[Leave > Contractors] They get no paid leave. Ask your agency.
```



## Where it breaks in production

- **A fixed number of characters.** It cuts sentences and table rows in half.
- **Lost headings.** Two chunks say "they get 20 days" about different groups.
- **Sentence splitting that guesses.** For English, `Intl.Segmenter` cuts "Ask Dr. Smith today." after "Dr.".
- **The sample's limits.** It reads line by line, so a hard wrapped paragraph breaks mid sentence, a `#` inside a code block looks like a heading, and one very long sentence exceeds the limit.
- **Tables as running text.** A value loses its column name.
- **Stale chunks.** The document changed and its old pieces are still in the index.
- **Permissions dropped.** The chunk must carry who may read its document.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Small chunks | Precise matches | Context is missing |
| Large chunks | More context | Weaker matches, more tokens |
| Overlap | A rule on a boundary survives | Duplicates in results |
| Generated context | Better retrieval on many sets | A model call for every chunk, again on change |

## Interview questions

### How big should a chunk be? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** It depends on the documents and the questions, so measure. Start from the structure: a section or a few paragraphs, with a maximum. Build a set of questions with known answers, try two or three sizes, and compare how often the right passage is retrieved. Consider what the context window and cost allow for the top results.

**Follow-ups**

- What if sections are very long?
- What does overlap fix?

**Red flags**

- A magic number with no measurement
- Ignoring document structure

</details>

### The right document is in the index but the answer is never found. What do you check? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Look at the chunks themselves. The answer may be split in two, or the piece may lack the words a question would use because the subject is named only in a heading. Check the exact terms with keyword search, since codes and names can be missed by embeddings. Then check filters and ranking.

**Follow-ups**

- How would you add the missing subject?
- How do you keep this from coming back?

**Red flags**

- Raising the number of results until it appears
- Changing the model first

</details>

### A document changes every hour. How do you keep the index right? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Give chunks stable ids from document and position or content hash, compare on each change, re-embed only what differs and delete what is gone. Handle delete and permission changes as quickly as edits, and record when each document was last indexed so you can alert on lag.

**Follow-ups**

- What happens to cached answers?
- What if a change event is lost?

**Red flags**

- Rebuilding everything on every change
- Never deleting old chunks

</details>

## Practise

**Exercise.** In `chunk.mjs`, change `chunk(doc, 60)` to `chunk(doc, 500)`.

**Expected result.** Two chunks, one per heading. The limit joins sentences under one heading and never joins two headings.
