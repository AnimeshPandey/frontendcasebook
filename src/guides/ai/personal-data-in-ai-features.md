---
title: "Personal data in AI features"
description: "What to send to a model, redaction and its limits, logs, retention, deletion and the questions a privacy review asks."
order: 36
checked: 2026-12-28
sources:
  - name: "GDPR, article 5: principles"
    url: https://gdpr-info.eu/art-5-gdpr/
  - name: "Claude docs: API and data retention"
    url: https://platform.claude.com/docs/en/manage-claude/api-and-data-retention
related:
  - ai/output-guardrails
  - ai/tracing-agent-runs
  - backend/audit-logs
  - backend/secrets-and-encryption
  - fde/air-gapped-deployment
---

## In brief

A model call copies data somewhere else: to a provider, into logs, caches, vector indexes and test sets. Send only what the task needs, know where each copy lives and for how long, and be able to delete it. This is engineering guidance, not legal advice.

## How it works

- **Minimise.** GDPR calls for data that is adequate, relevant and limited to what is necessary. Pick fields. Do not send the whole record.
- **Redact** identifiers the model does not need, and put them back afterwards.
- **Know the provider terms.** What is stored, for how long, and which features are covered by a stricter arrangement. Anthropic documents this feature by feature.
- **Treat logs and traces as personal data.** Limit who reads them and expire them.
- **Index with permissions.** A vector index built from private documents needs the same access rules.
- **Delete everywhere.** Source, chunks, vectors, caches, traces and test sets.

Save this as `redact.mjs`.

```js
// Swap identifiers for placeholders before the text leaves, and swap them back after.
function redact(text) {
  const kept = new Map();
  const swap = (pattern, label) => (input) => input.replace(pattern, (value) => {
    const found = [...kept].find(([, v]) => v === value)?.[0];
    const key = found ?? `[${label}_${kept.size + 1}]`;
    kept.set(key, value);
    return key;
  });
  const clean = [swap(/[\w.+-]+@[\w-]+\.[\w.]*\w/g, 'EMAIL'), swap(/\b\d{10}\b/g, 'PHONE')]
    .reduce((out, step) => step(out), text);
  const restore = (reply) => reply.replace(/\[[A-Z]+_\d+\]/g, (key) => kept.get(key) ?? key);
  return { clean, restore };
}

const { clean, restore } = redact('Meera (meera@example.com, 9876543210) asks about order 41.');
console.log(clean);
console.log(restore('I will write to [EMAIL_1].'));
```

It prints:

```text
Meera ([EMAIL_1], [PHONE_2]) asks about order 41.
I will write to meera@example.com.
```

Note what was not caught: the name. The mapping stays in your process, so the reply can be restored without the provider seeing the address.

## Where it breaks in production

- **Redaction by pattern misses.** Names, addresses and odd formats pass straight through.
- **Test sets copied from production.** Personal data ends up in a repository.
- **A summary that keeps the secret.** Memory or conversation summaries carry details forward.
- **Answering from another person's data.** A shared cache or index keyed too loosely.
- **Deletion that stops at the database.** The vectors and the logs still hold it.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Send less | Least risk | Sometimes a weaker answer |
| Placeholders | The provider does not see identifiers | Patterns miss things, restore can go wrong |
| Self hosted model | Data stays in your network | You run it, and it may be weaker |
| Short log retention | Less to leak | Harder debugging |

## Interview questions

### A support assistant gets the whole customer record. What would you change? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Send only the fields the task needs, and leave out payment and identity data.

**Follow-ups**

- How do you decide what it needs?

**Red flags**

- Sending everything in case it helps

</details>

### What are the limits of redacting with patterns? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** They catch fixed formats, not names or free text, and a new format slips through. Treat it as one layer.

**Follow-ups**

- How would you measure misses?

**Red flags**

- Claiming the data is now anonymous

</details>

### A user asks for their data to be deleted. Where is it? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The source tables, chunks and vectors, caches, traces, logs, test sets and whatever the provider holds. Keep a map and test the deletion.

**Follow-ups**

- What about backups?

**Red flags**

- Deleting one row

</details>

### A customer will not allow data to leave their network. What are the options? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A model on their machines or inside their own cloud network. A provider contract helps only if they change the rule. State what you lose in quality and operations, and test on their data there.

**Follow-ups**

- What do you still log?

**Red flags**

- Promising the same quality without testing

</details>

## Practise

**Exercise.** In `redact.mjs`, write the phone number as `98765 43210`. Predict the first line of output.

**Expected result.** `Meera ([EMAIL_1], 98765 43210) asks about order 41.` The number goes out, and so does the name in both versions.
