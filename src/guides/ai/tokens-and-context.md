---
title: "Tokens, context windows and why a reply stopped"
description: "What fills the window, how to trim history without breaking it, and what each stop reason asks of you."
order: 24
checked: 2026-12-29
sources:
  - name: "Claude API: context windows"
    url: https://platform.claude.com/docs/en/build-with-claude/context-windows
  - name: "Claude API: stop reasons"
    url: https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons
  - name: "Claude API: token counting"
    url: https://platform.claude.com/docs/en/build-with-claude/token-counting
  - name: "Claude API: errors"
    url: https://platform.claude.com/docs/en/api/errors
  - name: "Claude API: a thinking block bound to a different conversation"
    url: https://platform.claude.com/docs/en/build-with-claude/preserved-thinking/fix-bound-to-a-different-conversation
related:
  - ai/context-and-caching
  - ai/latency-and-cost
  - ai/tool-use
---

## In brief

A model reads and writes **tokens**, pieces of text shorter than words on average. You pay for them, rate limits count them, and they all have to fit in the **context window**.

The window holds everything: the system prompt, tool definitions, every earlier message and tool result, and the reply being written. A chat that worked for ten turns can fail at forty.

## How it works

Every turn sends the whole history again, so a long conversation costs more on each turn. Caching the unchanged start lowers the price. It does not make the history take less room.

Do not guess token counts from character counts when it matters. Providers have a counting endpoint. Claude's is free, has its own rate limit and returns an estimate. Different models can count the same text differently.

A reply ends for a reason, and the response says which.

| Claude's `stop_reason` | Meaning | Do |
|---|---|---|
| `end_turn`, `stop_sequence` | Finished, or hit your marker | Use it |
| `tool_use` | Wants a tool run | Run it and send the result |
| `pause_turn` | A server side tool loop paused | Send the reply back to continue |
| `max_tokens`, `model_context_window_exceeded` | Cut off | Say so, or continue. A tool call may be incomplete |
| `refusal` | Declined | Tell the user, or follow your fallback |
| `schema_enforcement_failed` | Output did not match your schema | Discard it and run no tool calls |

A cut off reply arrives as a success, with status `200`. Code that only checks the status shows half an answer as if it were whole.

Trimming history has a trap. A tool call and its result are a pair, and a request that keeps one without the other is rejected. Cut at whole turns.

Save this as `fit.mjs`.

```js
// Token counts would come from the provider's counting endpoint.
export function fit(history, budget) {
  const turns = [];
  for (const message of history) {
    if (message.from === "person" || turns.length === 0) turns.push([]); // a turn starts with the person
    turns.at(-1).push(message);
  }
  const kept = [];
  let left = budget;
  for (const turn of turns.reverse()) {
    const cost = turn.reduce((sum, message) => sum + message.tokens, 0);
    if (cost > left) break;
    left -= cost;
    kept.unshift(...turn);
  }
  return kept;
}

// The tempting version: drop the oldest message until it fits.
export function naive(history, budget) {
  const kept = [...history];
  while (kept.reduce((sum, message) => sum + message.tokens, 0) > budget) kept.shift();
  return kept;
}

export function next(reply) {
  switch (reply.stop_reason) {
    case "end_turn":
    case "stop_sequence":
      return "use it";
    case "tool_use":
      return "run the tool";
    case "pause_turn":
      return "send it back to continue";
    case "max_tokens":
    case "model_context_window_exceeded":
      return "mark it as cut off";
    case "refusal":
      return "say it was declined";
    default:
      return "do not treat it as complete";
  }
}

const history = [
  { from: "person", what: "question", tokens: 100 },
  { from: "model", what: "tool call", tokens: 300 },
  { from: "tool", what: "tool result", tokens: 2000 },
  { from: "model", what: "answer", tokens: 200 },
  { from: "person", what: "follow up", tokens: 50 },
  { from: "model", what: "reply", tokens: 400 },
];

const budget = 4300 - 1000 - 500; // window, less room for the reply, less system prompt and tools
const names = (messages) => messages.map((message) => message.what).join(", ") || "nothing";
console.log("naive keeps", "|", names(naive(history, budget)));
console.log("fit keeps  ", "|", names(fit(history, budget)));
console.log("tiny budget", "|", names(fit(history, 300)));
for (const stop_reason of ["end_turn", "max_tokens", "something_new"]) console.log(stop_reason.padEnd(11), "|", next({ stop_reason }));
```

It prints:

```text
naive keeps | tool result, answer, follow up, reply
fit keeps   | follow up, reply
tiny budget | nothing
end_turn    | use it
max_tokens  | mark it as cut off
something_new | do not treat it as complete
```

The naive version kept a result whose call is gone. `fit` keeps less, and keeps each call with its result. When even the newest turn does not fit, it returns nothing, and your code has to decide: shorten the input, summarise, or say that it is too long.

On current Claude models there is a second reason to be careful. Thinking blocks are bound to the history before them, so editing earlier messages can get a request rejected. If you drop old turns yourself, also remove the thinking blocks from the turns you keep, or ask the API to drop the failing ones by setting `thinking.block_binding.prefix_mismatch_behavior` to `drop_block`, which needs a beta header. Dropping them can cost more output tokens and loses some cached input. Anthropic's advice is to keep the history append only and to use the API's own compaction or context editing for long conversations.

## Where it breaks in production

- **Room for the reply is forgotten.** The input fits and the answer is cut off.
- **A huge tool result.** One log file or query result fills the window. Limit what tools return and page the rest.
- **Tool definitions add up.** Many connected tools cost tokens on every turn before anyone types.
- **A summary loses the one fact that mattered.** Keep exact values such as ids and limits outside the summary.
- **New stop reasons.** Code whose default is "finished" treats a future value as success.
- **Counts from another model.** A budget measured on the old model is wrong after a switch.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Send everything | Nothing is lost | Price and latency grow each turn |
| Drop old turns | Simple and predictable | The model forgets, and history edits have rules |
| Summarise or compact | Keeps the thread of the work | Details can go, and it costs a call |
| Retrieve on demand | Small requests | A search step that can miss |
| A larger window | Room to work | A full window is still paid for and read |

## Interview questions

### Why does a long chat get slower and more expensive? (junior)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The model keeps no memory between requests, so the whole history is sent each time. More tokens cost more and take longer to read, and the window has a limit.

**Follow-ups**
- What does caching change?

**Red flags**
- "The model remembers the conversation."

</details>

### Users report answers that stop in the middle of a sentence. (mid)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** I check the stop reason in the logs. If it is the output limit, I raise it where that makes sense, and in any case the interface says the answer was cut off and offers to continue. A success status is not proof of a whole answer.

**Follow-ups**
- What if the cut off block was a tool call?

**Red flags**
- Fixing it in the prompt with "be brief" and nothing else.

</details>

### An agent fails after about thirty steps. Find out why. (senior)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** I plot input tokens per step. Usually tool results pile up. I cap and paginate results, keep references instead of whole documents, and compact old steps. I check that whatever trims the history never splits a call from its result, and that limits and stop reasons are logged.

**Follow-ups**
- Which facts must survive compaction?

**Red flags**
- Moving to a bigger window without measuring.

</details>

### Set a token budget policy for a product with many AI features. (staff)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Each feature states its budget for input and output, what gets cut first and what the user sees at the limit. Budgets are enforced in one place, counted per tenant and reviewed against quality measures, since trimming saves money until answers get worse. A model change means counting again.

**Follow-ups**
- Who decides what a feature may spend?

**Red flags**
- One limit for every feature.

</details>

## Practise

**Exercise.** Change `fit` so that it always keeps the first turn, which holds the task, and then as many of the newest turns as fit.

**Expected result.** With a budget of 3100 it keeps all six messages. With 2800 it keeps the first turn, from the question to the answer, and drops the follow up and the reply, which no longer fit beside it.
