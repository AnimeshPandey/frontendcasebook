---
title: Authorization and multi tenancy
description: Deciding who may do what, keeping one customer away from another and where the check has to live so that one new endpoint cannot skip it.
order: 12
checked: 2026-12-27
sources:
  - name: "OWASP API1:2023 Broken Object Level Authorization"
    url: https://api-security.owasp.org/editions/2023/en/0xa1-broken-object-level-authorization/
  - name: "PostgreSQL: Row security policies"
    url: https://www.postgresql.org/docs/current/ddl-rowsecurity.html
related:
  - backend/sessions-and-cookies
  - ai/tool-use
---

## In brief

Signing in says who someone is. Authorization decides, for each request, whether this person may do this to this thing. OWASP puts this first in its list of API risks: the caller changes an id in the address and reads another person’s record.

## How it works

Three questions, in this order: is this thing in the caller's tenant, does the caller's relationship to it allow the action, and does their role?

Save this as `can.mjs`:

```js
const PERMISSIONS = { viewer: ['read'], editor: ['read', 'write'], admin: ['read', 'write', 'delete'] };
const OWNER = ['read', 'write'];

function can(user, action, resource) {
  if (!user.tenantId || resource?.tenantId !== user.tenantId) return false; // tenant first, always
  if (user.id && resource.ownerId === user.id && OWNER.includes(action)) return true;
  return Object.hasOwn(PERMISSIONS, user.role) && PERMISSIONS[user.role].includes(action);
}

const asha = { id: 'u1', tenantId: 't1', role: 'viewer' };
const root = { id: 'u9', tenantId: 't2', role: 'admin' };
const doc = { id: 'd1', tenantId: 't1', ownerId: 'u1' };
console.log('owner writes:', can(asha, 'write', doc));
console.log('owner deletes as viewer:', can(asha, 'delete', doc));
console.log('admin of another tenant reads:', can(root, 'read', doc));
console.log('unknown role:', can({ ...asha, id: 'u2', role: 'guest' }, 'read', doc));
console.log('missing resource:', can(asha, 'read', undefined));
```

It prints `true`, then four times `false`: an owner who is a viewer cannot delete, an admin of another tenant cannot read, an unknown role gets nothing and a missing resource is refused. Everything not granted is denied, including a role or an action that is not in the list and a record with no tenant. Note that any viewer can read every document in their own tenant: if records are private to a person, the role must not grant read.

| Model | The decision uses | Fits |
|---|---|---|
| Roles (RBAC) | The user's role | A few clear job types |
| Attributes (ABAC) | Properties of user, thing and request | Rules such as region or amount |
| Relationships | Who is linked to what | Sharing, folders, teams |

Keep the decision in one place that every route calls, and scope the query itself by tenant, so a forgotten check returns nothing. A database can hold that rule as a backstop, as PostgreSQL row security does. It does nothing for superusers or roles with `BYPASSRLS`, and normally nothing for the table owner, so connect as a different role or use `FORCE ROW LEVEL SECURITY`.

## Where it breaks in production

### The id is trusted

`GET /invoices/1042` loads invoice 1042 and returns it. OWASP ranks this first among API risks. Load by id and tenant together, and check the action on what you loaded.

### The button is hidden

Hiding a control is a convenience for honest users. The request can still be sent. Every check must be on the server.

### The second door

The export job, the search index, the webhook, the admin script and the cache each reach the same data. A check in the controller does not cover them.

### A cache keyed without the tenant

A response cached under `/reports/today` is served to the next customer who asks. Put the tenant and, where it matters, the user in the key.

## Trade-offs

| Tenancy | Gain | Cost |
|---|---|---|
| Shared tables with a tenant column | Cheap, one schema to change | Isolation depends on every query or a database policy |
| Schema per tenant | Clearer separation | Migrations run many times |
| Database per tenant | Strong isolation, per customer restore | Cost and operations grow with customers |

## Interview questions

### A user can read another user’s order by changing the number. Fix it. (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Check on the server that the order belongs to the caller, best by including the tenant and the owner in the query. Random ids make guessing harder and do not fix it.

**Follow-ups**

- Do you answer 403 or 404?

**Red flags**

- Making the id longer and stopping there.

</details>

### Where does the permission check live? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** In one authorization function or layer that the routes and jobs call, with the data query scoped by tenant. Tests try every endpoint as a user of another tenant and expect refusal.

**Follow-ups**

- How do you stop a new endpoint from skipping it?

**Red flags**

- An if statement copied into each handler.

</details>

### Permissions are becoming unmanageable. What do you do? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Write down the real questions the product asks, then choose a model that answers them: often roles for the organisation plus relationships for shared objects. Separate the policy from the code, log decisions with the reason, and migrate by running old and new side by side and comparing.

**Follow-ups**

- How do you answer ’who can see this file?’

**Red flags**

- Adding one more role for every exception.

</details>

## Practise

**Exercise.** Add sharing: a resource may list user ids in `sharedWith`, which grants read in the same tenant only. Test with users whose role is `guest`, which has no permissions of its own. Add a test where a shared id belongs to another tenant.

**Expected result.** A listed guest can read and cannot write. An unlisted guest is refused. The outsider in the list is refused, because the tenant check comes first.
