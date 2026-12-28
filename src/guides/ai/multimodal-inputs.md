---
title: "Images and documents as input"
description: "What an image costs in tokens, why it may be shrunk before the model sees it, how PDFs are read and why a picture can carry instructions."
order: 31
checked: 2026-12-28
sources:
  - name: "Anthropic: vision"
    url: https://platform.claude.com/docs/en/build-with-claude/vision
  - name: "Anthropic: PDF support"
    url: https://platform.claude.com/docs/en/build-with-claude/pdf-support
  - name: "OWASP: prompt injection"
    url: https://genai.owasp.org/llmrisk/llm01-prompt-injection/
related:
  - ai/tokens-and-context
  - ai/prompt-injection
  - ai/latency-and-cost
  - ai/structured-output
---

## In brief

A model that accepts images reads screenshots, photos and scanned forms without a separate recognition step. The image turns into tokens, so size is cost, and the model can misread it. Treat what it reads as a guess to check. The numbers here are for Claude, and other providers count differently.

## How it works

- **Patches.** Claude cuts an image into squares of 28 by 28 pixels and counts one visual token for each.
- **Limits.** An image over the model's limit for long edge or visual tokens is scaled down first. The limits differ by model. Screenshots returned through the computer use tools are rejected instead, so resize those yourself.
- **Order.** Claude works best when images come before the text that asks about them.
- **PDFs.** Each page is read as an image and as extracted text. Anthropic puts the text at 1,500 to 3,000 tokens a page, with the image on top.
- **Untrusted content.** Words inside an image are input like any other, and can be written to steer the model.

Save this as `tokens.mjs`.

```js
// Visual tokens for an image that is small enough not to be resized:
// one for each 28 by 28 pixel patch, counting part patches as whole ones.
const tokens = (width, height) => Math.ceil(width / 28) * Math.ceil(height / 28);

const images = [
  ['icon', 200, 200],
  ['photo', 1000, 1000],
  ['square screenshot', 1092, 1092],
  ['the photo at half size', 500, 500],
];
for (const [name, width, height] of images) console.log(`${name} ${width}x${height}: ${tokens(width, height)}`);

const agentSteps = 100;
console.log(`${agentSteps} screenshots: ${agentSteps * tokens(1000, 1000)} full, ${agentSteps * tokens(500, 500)} at half size`);
```

It prints:

```text
icon 200x200: 64
photo 1000x1000: 1296
square screenshot 1092x1092: 1521
the photo at half size 500x500: 324
100 screenshots: 129600 full, 32400 at half size
```

Halving the width and the height takes roughly a quarter of the tokens, which matters most where images repeat.

## Where it breaks in production

- **Small print lost to scaling.** Crop to the part that matters instead of sending the whole page at once.
- **Low quality input.** Blurry, rotated or tiny images lead to confident mistakes. Check them before you send them.
- **Exact positions.** Coordinates are approximate. Verify before you click or cut on them.
- **Screenshots that pile up.** An agent that takes one at every step fills its context with them.
- **Hidden instructions.** A document or picture from outside can carry text aimed at the model. Limit what the model may do with it.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Send full size | Fine detail | More tokens and slower requests |
| Downscale first | Cheaper and predictable | Small text may be lost |
| Model reads the document | Layout and charts are seen | Cost on every page |
| Extract text yourself first | Cheap to search and reuse | Loses layout and pictures |

## Interview questions

### Why did a large screenshot cost about the same as a smaller one? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Above the model's limit it is scaled down before processing, so the token cost stops rising. The detail you lost went with it.

**Follow-ups**

- How would you read the small text?

**Red flags**

- Assuming every pixel is read.

</details>

### Extract totals from scanned invoices. How do you make it reliable? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Check image quality first, ask for structured output with a place to say unreadable, verify sums against line items, and send doubtful ones to a person.

**Follow-ups**

- The model reads 1 as 7.

**Red flags**

- Trusting the output because it is well formed.

</details>

### An agent works from screenshots and gets slow and costly. What do you do? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Count tokens per step, lower the resolution where detail is not needed, drop old screenshots in batches so the cache survives, use the page's text or accessibility tree where there is one, and cache the stable prefix.

**Follow-ups**

- It now misses small buttons.

**Red flags**

- A bigger context window as the fix.

</details>

### Users upload documents that your assistant reads and then acts. What is the risk? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Injected instructions in text or images. Separate reading from acting, give the reader no tools, treat what the reader returns as untrusted and pass on only checked fields, require approval for actions, and limit what data can leave. Filtering helps and is not enough.

**Follow-ups**

- The text is invisible to people.

**Red flags**

- A system prompt that says to ignore instructions, and nothing else.

</details>

## Practise

**Exercise.** In `tokens.mjs`, add an image of 1009 by 1000 pixels. Predict how many more tokens it costs than 1000 by 1000.

**Expected result.** 36 more: 1332 against 1296. Nine extra pixels of width need a whole new column of patches.
