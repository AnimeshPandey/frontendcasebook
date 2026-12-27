---
title: Running a model in the browser
description: "Chrome's built-in model and your own model on WebGPU: what has to be true on the device, what fails quietly and when to use a server instead."
order: 15
checked: 2026-12-27
sources:
  - name: "Chrome: The Prompt API"
    url: https://developer.chrome.com/docs/ai/prompt-api
  - name: "Chrome: Get started with built-in AI"
    url: https://developer.chrome.com/docs/ai/get-started
  - name: "Chrome: Built-in model management"
    url: https://developer.chrome.com/docs/ai/understand-built-in-model-management
  - name: "Chrome: Built-in AI API status"
    url: https://developer.chrome.com/docs/ai/built-in-apis
  - name: "Transformers.js documentation"
    url: https://huggingface.co/docs/transformers.js/index
  - name: "Transformers.js: Running models on WebGPU"
    url: https://huggingface.co/docs/transformers.js/guides/webgpu
related:
  - ai/latency-and-cost
  - ai/structured-output
  - ai/evals
---

## In brief

A model can run on the person's own device. Text does not leave it, there is no charge per call and it works without a network once the model is there. The price is that you do not control the device. Many visitors cannot run it, so it is an extra path, and you need the other one too.

## How it works

There are two routes. Chrome has built-in APIs backed by a model that the browser downloads and manages. Or you ship a model yourself with a library such as Transformers.js, which runs on the CPU through WebAssembly by default and on the GPU through WebGPU if you ask.

In Chrome the Prompt API is available to web pages from Chrome 148, the Summarizer from 138, and Writer, Rewriter and Proofreader are still developer trials. For the Prompt, Summarizer, Writer, Rewriter and Proofreader APIs, Chrome's documentation asks for a desktop system, at least 22 GB of free space and either more than 4 GB of video memory or 16 GB of RAM with 4 cores. Phones are not supported.

`availability()` answers with one of four states: unavailable, downloadable, downloading or available. Ask it with the same options you will prompt with. The object existing does not mean a model is ready.

Save this as `route.mjs`:

```js
// Use the on-device model when it is ready. Otherwise use the server. Never wait on a download:
// starting one belongs in a click handler of its own.
const LABELS = ['bug', 'billing', 'other'];
const OPTIONS = {
  expectedInputs: [{ type: 'text', languages: ['en'] }],
  expectedOutputs: [{ type: 'text', languages: ['en'] }],
};

export async function classify(text, { ai = globalThis.LanguageModel, server, signal }) {
  let session;
  try {
    if (ai && (await ai.availability(OPTIONS)) === 'available') {
      const task = `Classify the support message as one of: ${LABELS.join(', ')}.`;
      session = await ai.create({ ...OPTIONS, initialPrompts: [{ role: 'system', content: task }], signal });
      const schema = { type: 'string', enum: LABELS };
      const label = JSON.parse(await session.prompt(text, { responseConstraint: schema, signal }));
      if (LABELS.includes(label)) return { label, ran: 'device' };
    }
  } catch (error) {
    if (signal?.aborted) throw error; // the person cancelled
  } finally {
    session?.destroy();
  }
  signal?.throwIfAborted();
  return { label: await server(text, signal), ran: 'server' };
}
```

Save this as `route-check.mjs`:

```js
import { classify } from './route.mjs';

const fake = (state, reply) => ({
  availability: async () => state,
  create: async () => ({ prompt: async () => reply(), destroy() {} }),
});
const server = async () => 'billing';
const devices = {
  'no API': null,
  'not downloaded': fake('downloadable', () => '"bug"'),
  'ready': fake('available', () => '"bug"'),
  'bad reply': fake('available', () => 'Sure! It is a bug.'),
  'input too long': fake('available', () => { throw new Error('QuotaExceededError'); }),
};
for (const [name, ai] of Object.entries(devices)) {
  console.log(name, JSON.stringify(await classify('I was charged twice', { ai, server })));
}
```

It prints:

```text
no API {"label":"billing","ran":"server"}
not downloaded {"label":"billing","ran":"server"}
ready {"label":"bug","ran":"device"}
bad reply {"label":"billing","ran":"server"}
input too long {"label":"billing","ran":"server"}
```

The check uses a stand-in model, so it tests your routing and not the model. Test the real one with a set of examples, as for any model.

## Where it breaks in production

### The first use is a download

If the state is `downloadable`, creating a session starts the download and Chrome requires a user action such as a click. `classify` never does that, so offer the download from your own button. Ask first, show progress and keep the server path working meanwhile. Do not start a large download on a metered connection.

### The model disappears

Chrome can remove the model, for example when disk space runs low or it has not been used. Check availability each time and keep the server path tested.

### The conversation loses its start

A session has a limited context window. When a prompt does not fit, the oldest prompt and reply pairs are dropped and a `contextoverflow` event fires. The system prompt stays. Listen for the event if earlier turns matter.

### Privacy is promised and then broken

A fallback sends the text to your server. Say so, or offer no fallback for the features you promise are private.

### It works on the developer's machine

Cross origin frames need `allow="language-model"`, Web Workers cannot use the Prompt API, and it supports a short list of languages. Report which path ran, without the text, so you know how many visitors the device path serves.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Built-in model | No download of your own | Few browsers, strict hardware needs, a model you cannot choose |
| Your own model on WebAssembly | Runs in most browsers | Slow for anything large, a download per site |
| Your own model on WebGPU | Uses the graphics processor | Not every browser or device has it |
| Server model | Same result for everyone | A cost per call and text leaves the device |

## Interview questions

### Why not run every AI feature on the device? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Many devices cannot, the first use needs a download, the models are small and you cannot fix a bad answer by changing the server. Use it where the task is small and privacy or offline use matters.

**Follow-ups**

- Which tasks suit a small model?

**Red flags**

- ‘It is free, so use it everywhere.’

</details>

### A summarise button does nothing for some users. How do you find out why? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Log the availability state and which path ran, check for a missing user action before the download, handle errors from create and prompt, and make the fallback visible.

**Follow-ups**

- What do you show during a download?

**Red flags**

- Checking only that the object exists.

</details>

### When would you move classification onto the device? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Measure the share of eligible devices and the accuracy on your own examples against the server model. Move it if both are good enough and the saving or the privacy gain is real. Keep one evaluation set for both paths and watch for drift when the browser updates its model.

**Follow-ups**

- How do you notice that the built-in model changed?

**Red flags**

- Comparing on a handful of examples.

</details>

## Practise

**Exercise.** Add a time limit to `classify` so a slow device model falls back to the server, without cancelling the server call when the limit passes.

**Expected result.** A stand-in model that never answers leads to `"ran":"server"` after your limit. When the caller aborts, the function throws and does not call the server.
