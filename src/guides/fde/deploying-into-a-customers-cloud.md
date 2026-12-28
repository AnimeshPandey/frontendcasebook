---
title: "Deploy into a customer's cloud"
description: "Who runs what, access by role instead of stored keys, the confused deputy problem, private connectivity and how updates reach them."
order: 17
checked: 2026-12-28
sources:
  - name: "AWS IAM: access for third parties"
    url: https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_common-scenarios_third-party.html
  - name: "AWS IAM: the confused deputy problem"
    url: https://docs.aws.amazon.com/IAM/latest/UserGuide/confused-deputy.html
  - name: "AWS: what is PrivateLink"
    url: https://docs.aws.amazon.com/vpc/latest/privatelink/what-is-privatelink.html
  - name: "Microsoft: what is Azure Private Link"
    url: https://learn.microsoft.com/en-us/azure/private-link/private-link-overview
related:
  - fde/air-gapped-deployment
  - fde/connecting-customer-systems
  - fde/debugging-at-a-customer
  - fde/data-migration
  - fde/security-review
---

## In brief

Customers with strict rules may ask you to run in their account, or to connect to it privately. Settle early who operates, who pays, who can see logs and how a fix reaches them. Those four answers shape the design more than the code does.

## How it works

There are three common shapes: you host everything; your software runs in the customer's account and you manage it from outside; or you hand them something to run themselves.

For access into their account, prefer a role they create and you assume over long lived keys. AWS describes the confused deputy problem: you, the trusted service, can be tricked into using one customer's role for another. The fix is an external ID that you generate, unique for each customer, which their trust policy requires. AWS does not treat it as a secret; its job is to tie a request to the right customer.

For traffic, private endpoints such as AWS PrivateLink and Azure Private Link let one side reach a service without going over the public internet.

Save this as `assume.mjs`.

```js
// A model of a role assumption check. Real checks are made by the cloud provider.
const roles = {
  'role/acme-reader': { trusts: 'vendor', externalId: undefined },
  'role/acme-reader-v2': { trusts: 'vendor', externalId: 'x7Qm-acme' },
};
const assume = (roleArn, caller, externalId) => {
  const role = roles[roleArn];
  if (!role || role.trusts !== caller) return 'denied';
  if (role.externalId !== undefined && role.externalId !== externalId) return 'denied';
  return 'ALLOWED';
};

// The vendor picks one id per tenant. The tenant cannot choose it.
const externalIds = { acme: 'x7Qm-acme', mallory: 'p2Vd-mallory' };
const connect = (tenant, roleArn) => assume(roleArn, 'vendor', externalIds[tenant]);

console.log('acme, own role, no id check    ', connect('acme', 'role/acme-reader'));
console.log('mallory, acme role, no id check', connect('mallory', 'role/acme-reader'));
console.log('acme, own role, id check       ', connect('acme', 'role/acme-reader-v2'));
console.log('mallory, acme role, id check   ', connect('mallory', 'role/acme-reader-v2'));
```

It prints:

```text
acme, own role, no id check     ALLOWED
mallory, acme role, no id check ALLOWED
acme, own role, id check        ALLOWED
mallory, acme role, id check    denied
```

Without the check, one tenant can point your service at another tenant's role.

## Where it breaks in production

- **The customer picks the external ID.** Then an attacker can type someone else's. You generate it.
- **Broad permissions for setup that stay.** Separate the install role from the run role, and remove the first.
- **No way to see inside.** A bug appears and you have no logs. Agree a support bundle with secrets removed.
- **Version spread.** Each customer is on a different release. Set a supported window and write migrations that skip versions safely.
- **Their change breaks you.** A new egress rule or a rotated certificate. Run a health check that names what is blocked.
- **Cost surprise.** Your defaults run on their bill. Show the estimate first.

## Trade-offs

| Shape | Gives | Costs |
| --- | --- | --- |
| Your cloud | One version, fast fixes | Their data leaves their account |
| Managed in their cloud | Data stays, you still operate | Cross account access to secure and explain |
| They run it | Full control for them | Slow updates, support by description |

Ask which rule forces the harder shape. Sometimes a private endpoint and a region are enough.

## Interview questions

### How do you access a customer AWS account from your service (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A role in their account that trusts your account, with least privilege, assumed for short lived credentials, requiring an external ID you issued for that customer. Log every assumption and let them revoke it by deleting the role.

**Follow-ups**

- What goes wrong without the external ID?

**Red flags**

- Asking for an access key and storing it.
- Administrator access to make setup easy.

</details>

### Design the deployment of your product inside a bank that allows no inbound connections (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The install pulls signed releases through their approved path, runs with their identity provider and keys, sends out only what they allow, and keeps logs inside. Support works from a redacted bundle they choose to send. Plan upgrades, rollback, backups and who is paged.

**Follow-ups**

- How does an urgent security fix reach them?
- What will you refuse to support?

**Red flags**

- A secret tunnel for convenience.
- No rollback plan.

</details>

### What do you ask before agreeing to run in their account (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Who operates it, who is on call, which regions and services are allowed, how access and changes are approved, where logs may go, and who pays for what.

**Follow-ups**

- Who can answer each?

**Red flags**

- Starting with the Terraform.

</details>

## Practise

**Exercise.** Run the sample. Then let `connect` take the external ID from the tenant as an argument, and have mallory send `x7Qm-acme`.

**Expected result.** Mallory is allowed again. The check only works when the vendor, not the tenant, supplies the value.
