---
title: "Trimming a long conversation"
description: "Keep a long agent run inside its context: what to drop, keeping tool calls with their results, clearing old results, summaries and the prompt cache."
order: 47
exercise: trimming-conversation-history
checked: 2026-12-28
sources:
  - name: "Claude docs: context windows"
    url: https://platform.claude.com/docs/en/build-with-claude/context-windows
  - name: "Claude docs: context editing"
    url: https://platform.claude.com/docs/en/build-with-claude/context-editing
  - name: "Claude docs: handling tool calls"
    url: https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
related:
  - ai/context-and-caching
  - ai/agent-memory
  - ai/tokens-and-context
---

## In brief

A long run fills the context, costs more at each step and recalls less accurately as it grows. Trimming helps, as long as what is left is still a valid conversation that holds what the task needs.

## How it works

- **More is not free.** Claude's documentation calls the loss of accuracy as tokens grow context rot.
- **Cut at turn boundaries.** A tool result must directly follow its tool call, so drop the pair or neither.
- **Old tool results go first.** They are large and often already used. Claude's context editing, in beta, can clear them for you.
- **Summarise** what is dropped: decisions, open questions, identifiers.
- **Keep fixed:** instructions, the user's goal and any approvals.
- **Mind the cache.** Changing earlier content invalidates the cached prefix, so trim in large steps and not a little every turn.
- **Keep the full history** in your own store for the user and for debugging.

Save this as `history.mjs`.

```js
// Trimming a conversation. A tool result without its call, or a call without its result, is invalid.
// The role "tool" keeps the sample readable. Real APIs differ in where results go.
const history = [
  { role: 'user', text: 'Where is order 7?' },
  { role: 'assistant', call: 't1' },
  { role: 'tool', result: 't1' },
  { role: 'assistant', text: 'It left on Monday.' },
  { role: 'user', text: 'Can I change the address?' },
  { role: 'assistant', call: 't2' },
  { role: 'tool', result: 't2' },
  { role: 'assistant', text: 'Not after it has left.' },
];

const problems = (messages) => {
  const calls = new Set(messages.map((m) => m.call).filter(Boolean));
  const results = new Set(messages.map((m) => m.result).filter(Boolean));
  return [
    ...[...results].filter((r) => !calls.has(r)).map((r) => `result ${r} has no call`),
    ...[...calls].filter((c) => !results.has(c)).map((c) => `call ${c} has no result`),
  ];
};

// Keep whole turns, newest first. A turn starts with what the user said.
function lastTurns(messages, max) {
  const turns = [];
  for (const message of messages) {
    if (message.role === 'user' || !turns.length) turns.push([]);
    turns.at(-1).push(message);
  }
  const kept = [];
  for (const turn of turns.reverse()) {
    if (kept.length && kept.length + turn.length > max) break;
    kept.unshift(...turn);
  }
  return kept;
}

for (const max of [2, 6, 8]) {
  const naive = history.slice(-max);
  const whole = lastTurns(history, max);
  console.log(`limit ${max}: last messages -> ${problems(naive).join('; ') || 'valid'} | whole turns -> ${whole.length} messages, ${problems(whole).join('; ') || 'valid'}`);
}
```

It prints:

```text
limit 2: last messages -> result t2 has no call | whole turns -> 4 messages, valid
limit 6: last messages -> result t1 has no call | whole turns -> 4 messages, valid
limit 8: last messages -> valid | whole turns -> 8 messages, valid
```



## Where it breaks in production

- **An orphaned result** and the API rejects the request.
- **Editing earlier turns yourself** can invalidate thinking blocks in later assistant turns, Claude's documentation warns.
- **A constraint trimmed away,** so the agent does what it was told not to.
- **A summary that invents** or drops an identifier.
- **Summaries of summaries** drifting further each time.
- **Trimming every turn** and paying full price for input that could have been cached.
- **The same tool run again** because its result vanished.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Keep the last turns | Simple and exact | Forgets early facts |
| Clear old tool results | Large savings | May need to fetch again |
| Summarise | Keeps the thread | An extra call, can be wrong |
| Notes in a store | Survives restarts | The agent must read and write well |

## Interview questions

### An agent fails after about forty steps. What do you check? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Token count at failure, what the trimming removed and whether the history is still valid. Look for orphaned tool results and lost instructions.

**Follow-ups**

- What do you measure?
- How do you reproduce it?

**Red flags**

- Switching to a bigger model only
- Cutting messages by count

</details>

### What would you never trim? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Instructions, the goal, limits the user set, pending approvals and identifiers the task still needs. Put them where trimming cannot reach.

**Follow-ups**

- Where do they live?
- What about old errors?

**Red flags**

- Treating all messages alike
- Relying on the summary

</details>

### How does trimming affect cost? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** It sends fewer tokens but can break the cached prefix, which raises the price of the next call. Trim rarely and by a lot, then measure cost per completed task.

**Follow-ups**

- When is not trimming cheaper?
- What do you compare?

**Red flags**

- Ignoring caching
- No measurement

</details>

## Practise

**Exercise.** In `history.mjs`, change `if (kept.length && kept.length + turn.length > max) break;` to `if (kept.length + turn.length > max) break;`.

**Expected result.** At limit 2 the whole turn version keeps 0 messages. Always keep the newest turn, even over the limit, and shorten inside it if you must.

### Write it in the page

**Trim to a token budget.** Write `trimToBudget(messages, budget)`. Each message is `{ id, role, tokens }`, and `role` is `system`, `user`, `assistant` or `tool`. A turn starts at a user message. Always keep the system messages and the newest turn, even over the budget. Then add older turns, newest first, while the total fits, and stop at the first that does not. Return the kept ids in their original order. A real agent would also pin the user's goal.

<div class="lesson-step" data-step="write"></div>

<details>
<summary>A solution</summary>

```js
function trimToBudget(messages, budget) {
  const system = messages.filter((m) => m.role === 'system');
  const turns = [];
  for (const m of messages) {
    if (m.role === 'system') continue;
    if (m.role === 'user' || !turns.length) turns.push([]);
    turns[turns.length - 1].push(m);
  }
  const size = (list) => list.reduce((sum, m) => sum + m.tokens, 0);
  let used = size(system);
  let from = turns.length;
  // Whole turns only, so a tool call is never parted from its result.
  while (from > 0 && (from === turns.length || used + size(turns[from - 1]) <= budget)) {
    from -= 1;
    used += size(turns[from]);
  }
  const keep = new Set([...system, ...turns.slice(from).flat()]);
  // Filtering the original keeps the order, even for a system message sent later.
  return messages.filter((m) => keep.has(m)).map((m) => m.id);
}
```

</details>
