---
title: "Infrastructure as code"
description: "What a plan compares, why state matters, drift, locking, secrets in state and how to review an infrastructure change."
order: 49
checked: 2026-12-28
sources:
  - name: "Terraform: state"
    url: https://developer.hashicorp.com/terraform/language/state
  - name: "Terraform: plan"
    url: https://developer.hashicorp.com/terraform/cli/commands/plan
  - name: "Terraform: sensitive data"
    url: https://developer.hashicorp.com/terraform/language/manage-sensitive-data
related:
  - backend/deployment-strategies
  - backend/containers-and-health-checks
  - backend/kubernetes-for-application-developers
  - backend/secrets-and-encryption
---

## In brief

You describe servers, databases and rules in files, and a tool changes the real ones to match. The files are reviewed like code. The thing to understand is the third party in the comparison: the record of what the tool made before.

## How it works

- **Declare** the result you want, not the steps.
- **State** binds each item in your files to an object in the real system. Terraform keeps it and refreshes it before operations.
- **Plan** shows the changes without making them. Save the plan to a file and apply that file, so that you apply what was reviewed.
- **Apply** makes the changes and updates the state.
- **Lock.** Terraform locks the state for operations that write it, where the storage supports that.
- **Drift check.** `terraform plan -detailed-exitcode` exits with 2 when there are changes, so a scheduled job can notice edits made by hand. Run it on code that is already applied.

Save this as `plan.mjs`.

```js
// A plan compares three things: what the code asks for, what was recorded, what exists.
const wanted = { web: { size: 'small', copies: 3 }, queue: { size: 'small' } };
const recorded = { web: 'srv-1', cache: 'srv-2' };
const real = { 'srv-1': { size: 'small', copies: 5 }, 'srv-2': { size: 'small' }, 'srv-9': { size: 'big' } };

function plan(wanted, recorded, real) {
  const steps = [];
  for (const [name, config] of Object.entries(wanted)) {
    const found = real[recorded[name]];
    if (!found) steps.push(`create ${name}`);
    else {
      const changed = Object.keys(config).filter((key) => found[key] !== config[key]);
      if (changed.length) steps.push(`update ${name}: ${changed.map((key) => `${key} ${found[key]} to ${config[key]}`).join(', ')}`);
    }
  }
  for (const name of Object.keys(recorded)) if (!wanted[name]) steps.push(`delete ${name}`);
  return steps;
}

console.log(plan(wanted, recorded, real).join('\n'));
```

It prints:

```text
update web: copies 5 to 3
create queue
delete cache
```

This is a model of the idea, not of how Terraform is built. Note what it says about `srv-9`: nothing.

## Where it breaks in production

- **A replace hidden in a plan.** Some changes destroy and create. For a database that is data loss. Read for deletes and replaces.
- **Lost state.** The tool no longer knows what it made, and may try to create it all again.
- **Two people applying.** Without locking, they can overwrite each other's state.
- **Secrets in state.** Secrets you put in the configuration are stored in state and plan files, unless you use ephemeral or write only values. Local state is plain text.
- **Console fixes.** An urgent change made by hand is undone by the next apply unless it is written back into the files.
- **One huge state.** Every change is slow and a mistake reaches everything.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Declarative tool | Reviewable, repeatable | State to protect |
| Scripts | Full control of steps | You write the create, change and delete logic yourself |
| Remote shared state | Team can work, locking, access control | Something more to secure |
| Small states per service | Small blast radius | Values must be passed between them |

## Interview questions

### What does a plan show? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** What would be created, changed or destroyed to make reality match the files. It changes nothing.

**Follow-ups**

- What do you look for first?

**Red flags**

- Applying without reading it

</details>

### Why does the tool need state? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** To know which real object each block in the files refers to, so that it can change or remove the right one.

**Follow-ups**

- What if the state is deleted?

**Red flags**

- Saying it can always rediscover everything from names

</details>

### Someone changed a setting in the console. What happens? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** If the files set that value, the next plan shows a change back to it. Decide which is right, then either write it into the files or let the apply revert it.

**Follow-ups**

- How would you detect it sooner?

**Red flags**

- Applying over an incident fix without asking

</details>

### How would you set this up for ten teams? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Separate state per team and environment, reviewed modules, plans posted on the pull request, applies run by the pipeline with narrow credentials, and drift checks.

**Follow-ups**

- Who can apply to production?

**Red flags**

- One state file and admin keys on laptops

</details>

## Practise

**Exercise.** In `plan.mjs`, set `copies: 5` for `web` in `wanted`. Predict the plan. Does `srv-9` ever appear?

**Expected result.** Two lines: `create queue` and `delete cache`. `srv-9` never appears, because nothing records it. Resources made by hand are invisible to the plan.
