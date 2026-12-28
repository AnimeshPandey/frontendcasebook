---
title: "Ask for access, and give it back"
description: "Work inside a customer's systems with the least access that does the job: named accounts, expiry dates, secret handling, review and handing it back."
order: 23
checked: 2026-12-28
sources:
  - name: "NIST glossary: least privilege"
    url: https://csrc.nist.gov/glossary/term/least_privilege
  - name: "OWASP: secrets management"
    url: https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html
related:
  - fde/security-review
  - fde/deploying-into-a-customers-cloud
  - fde/handover
  - backend/secrets-and-encryption
---

## In brief

To build anything you need access to someone else's data and systems. Ask for exactly what the work needs, for as long as it needs it, in a way they can see and withdraw. It makes approval faster and an incident smaller.

## How it works

- **List what you need and why,** one line per permission. Start with read only.
- **Use their identity system** and a named account for each person. No shared logins.
- **Give services their own identity,** separate from any person.
- **Set an expiry** on every grant. Renewing is a small cost.
- **Keep secrets in their secret store,** prefer short lived credentials, and rotate.
- **Review on a date.** Remove what was unused.
- **Hand it back** at the end, and ask them to confirm.

Save this as `access.mjs`.

```js
// What a service account was given, against what the job needs. Names are made up.
const needed = ['orders:read', 'customers:read', 'tickets:write'];
const granted = [
  { permission: 'orders:read', until: '2027-03-31' },
  { permission: 'customers:*', until: '2027-03-31' },
  { permission: 'tickets:write', until: null },
  { permission: 'billing:write', until: '2027-03-31' },
];

const covers = (grant, need) =>
  grant === need || grant === '*' || (grant.endsWith(':*') && need.startsWith(grant.slice(0, -1)));

function review(grants, needs, today) {
  const findings = [];
  for (const { permission, until } of grants) {
    if (!needs.some((need) => covers(permission, need))) findings.push(`not needed: ${permission}`);
    else if (permission.endsWith('*')) findings.push(`too wide: ${permission}`);
    if (until === null) findings.push(`never expires: ${permission}`);
    else if (until < today) findings.push(`expired, remove: ${permission}`);
  }
  for (const need of needs) {
    if (!grants.some((g) => covers(g.permission, need))) findings.push(`missing: ${need}`);
  }
  return findings;
}

console.log(review(granted, needed, '2026-12-28').join('\n'));
```

It prints:

```text
too wide: customers:*
never expires: tickets:write
not needed: billing:write
```



## Where it breaks in production

- **Admin because it was faster.** It is rarely removed.
- **A wildcard grant** that covers far more than the one read you needed.
- **A key in chat, email or a repository.** Treat it as leaked and rotate it.
- **Your personal token running a job** that stops when you leave.
- **Access that outlives the project.**
- **Production data copied out** to make debugging easier.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Narrow grants | Small damage if something leaks | More requests and waiting |
| Broad grant | Fast to start | Hard to approve, harder to remove |
| Short lived credentials | A stolen one soon stops working | Renewal must work |
| Break glass account | Fixes an emergency | Needs logging and review |

## Interview questions

### The customer offers you an admin account to save time. What do you say? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Thank them and ask for the narrow set instead, listed with reasons. It protects them and you, and passes their security review. If something truly needs more, ask for it for a set time.

**Follow-ups**

- What if the narrow request takes two weeks?
- What do you build meanwhile?

**Red flags**

- Taking it
- Not knowing what you need

</details>

### A key appears in a shared channel. What now? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Tell the customer's security contact at once. Revoke and replace the key with them, or yourself if it is yours. Then check logs for use and remove the message. Deleting the message alone does not help.

**Follow-ups**

- Who do you tell?
- How do you stop it happening again?

**Red flags**

- Only deleting the message
- Hoping nobody saw it

</details>

### How do you make sure access ends with the engagement? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Expiry dates from the start, a list of every grant kept current, and an item in the handover that removes and verifies each one. A review catches what was missed.

**Follow-ups**

- What about jobs that still need access?
- Who owns the list?

**Red flags**

- Relying on memory
- Leaving service credentials with no owner

</details>

## Practise

**Exercise.** In `access.mjs`, change the date `2026-12-28` to `2027-04-01`.

**Expected result.** Three lines starting "expired, remove:" appear, for `orders:read`, `customers:*` and `billing:write`. The grant with no end date is still there.
