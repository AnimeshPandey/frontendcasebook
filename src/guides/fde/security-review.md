---
title: "Get through a customer security review"
description: "Draw the data flows, know what the law asks of a processor, answer the questionnaire with evidence and say plainly what you do not do."
order: 16
checked: 2026-12-28
sources:
  - name: "Regulation (EU) 2016/679, Article 28"
    url: https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32016R0679
  - name: "Cloud Security Alliance: Cloud Controls Matrix and CAIQ"
    url: https://cloudsecurityalliance.org/research/cloud-controls-matrix
related:
  - fde/connecting-customer-systems
  - fde/pilot-to-production
  - fde/air-gapped-deployment
  - ai/personal-data-in-ai-features
  - fde/demos-and-explaining
---

## In brief

Many pilots stop at the security team. Arrive with a one page data flow, a list of who else touches the data and honest answers. An FDE does not sign legal terms, and is usually the person who knows where the data really goes.

## How it works

Start from the flows: what data, from where, to whom, in which region, kept how long, encrypted how. Include logs, error reports, analytics, backups and the model provider.

Where the GDPR applies and you process personal data for the customer, Article 28 asks for a contract. Among other things it covers acting on documented instructions, keeping the data secure and confidential, not adding another processor without the customer's written authorisation, helping with people's requests and with breaches, returning or deleting the data at the end, and supporting audits. Your lawyers write it; you make it true.

Questionnaires are often based on a standard set. The Cloud Security Alliance publishes one, the CAIQ. Answer once, keep the evidence with each answer and date it.

Save this as `flows.mjs`.

```js
// A made up inventory for one customer whose personal data must stay in the EU.
const approved = new Set(['cloud-host', 'model-provider']);
const flows = [
  { name: 'ticket text to the model', to: 'model-provider', region: 'eu', personal: true, keptDays: 30 },
  { name: 'request logs', to: 'cloud-host', region: 'eu', personal: true, keptDays: null },
  { name: 'error reports', to: 'error-tracker', region: 'us', personal: true, keptDays: 90 },
  { name: 'usage counts', to: 'cloud-host', region: 'us', personal: false, keptDays: 365 },
];

const problems = (flow) => [
  !approved.has(flow.to) && 'recipient is not on the subprocessor list',
  flow.personal && flow.region !== 'eu' && 'personal data leaves the region',
  flow.personal && flow.keptDays == null && 'no retention limit',
].filter(Boolean);

for (const flow of flows) {
  const found = problems(flow);
  console.log(`${found.length ? 'FIX' : 'ok '} ${flow.name}${found.length ? `: ${found.join('; ')}` : ''}`);
}
```

It prints:

```text
ok  ticket text to the model
FIX request logs: no retention limit
FIX error reports: recipient is not on the subprocessor list; personal data leaves the region
ok  usage counts
```



## Where it breaks in production

- **The forgotten flow.** The product is reviewed, and the error tracker sends request bodies to another region.
- **A yes that is a plan.** An answer describes what you intend to build. It becomes a promise in the contract.
- **Stale answers.** A vendor was added after the questionnaire. Tie the subprocessor list to what the code calls.
- **Retention by accident.** Logs with personal data and no expiry.
- **Deletion nobody can perform.** Data sits in backups, caches, indexes and evaluation sets. Know how each one is cleared.
- **Late start.** The review begins the week before launch.

## Trade-offs

| Approach | Gives | Costs |
| --- | --- | --- |
| Send less data | Shorter review, smaller risk | Some features need more work |
| Run inside the customer's cloud | Their controls apply | Harder to deploy, debug and update |
| Accept the gap with a dated plan | The pilot can start | Only if the customer's risk owner agrees in writing |

Never trade honesty for a date. A discovered false answer ends more than one deal.

## Interview questions

### A customer asks where their data goes when a user asks your assistant a question. Answer (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Walk one request: browser, your service, retrieval store, model provider, logs, error tracking. For each, name the region, retention and who can read it. Mark what you have not verified and give a date.

**Follow-ups**

- What does the model provider keep?
- How would you prove it?

**Red flags**

- We do not store anything, with logs on.
- Guessing a retention period.

</details>

### The review finds that error reports go to a tool outside the approved region. The launch is in a week (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Stop the flow first: scrub bodies and identifiers or turn the reporter off for this tenant, and say what you lose. Check what was already sent and tell the customer through the agreed contact. Then choose a regional option or self hosting, and add a test or egress rule so it cannot return.

**Follow-ups**

- Who decides whether this must be reported?
- What changes in your process?

**Red flags**

- Deciding alone that nothing needs saying.
- Renaming the tool in the document.

</details>

### What do you do with a questionnaire item you cannot answer yes to (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Say no or partly, describe what you do today, name the compensating control, and give an owner and date if it will change. Let the customer decide about the risk.

**Follow-ups**

- When would you escalate?

**Red flags**

- Writing yes and hoping.

</details>

## Practise

**Exercise.** Run the sample. Add a flow for a nightly backup to another region that holds personal data and is kept for ever.

**Expected result.** It is flagged twice: personal data leaves the region, and there is no retention limit. Whether the recipient is listed depends on the `to` you gave it.
