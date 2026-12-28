---
title: "Audit logs"
description: "A record of who did what that a customer can rely on: what to write, when, and how to notice a change."
order: 33
checked: 2026-12-28
sources:
  - name: "OWASP: Logging"
    url: https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html
  - name: "PostgreSQL: GRANT"
    url: https://www.postgresql.org/docs/current/sql-grant.html
  - name: "Node.js: crypto"
    url: https://nodejs.org/api/crypto.html
related:
  - backend/logs-metrics-traces
  - backend/authorization-and-multi-tenancy
  - backend/webhooks-and-outbox
---

## In brief

An application log helps you debug. An audit log answers a customer: who changed this, when, and from where. It is read months later, often during a dispute, so it has to be complete, hard to alter and searchable by the people entitled to see it.

Business customers commonly ask for one before they buy, so expect to build it, and expect the screen that shows it to be yours too.

## How it works

Each entry records when, who, what was done, to which thing, whether it worked, and where the request came from. Write it in the same database transaction as the change. Then there is no change without an entry and no entry claiming a change that was rolled back. A refused or failed attempt has no change to commit, so write its entry in its own transaction. If entries go to another system, write them to an outbox table first and ship them from there.

Protect the table: the application's database role may insert and read. It may not update, delete or truncate, and it must not own the table. To notice tampering by someone with more rights, each entry can carry a hash of itself and the entry before it.

Save this as `audit-chain.mjs`.

```js
import { createHash } from "node:crypto";

// Every field except the hash itself, in a fixed order, so that a field added later is covered too.
const digest = (previous, { hash, ...fields }) =>
  createHash("sha256").update(previous).update(JSON.stringify(Object.entries(fields).sort())).digest("hex");

export function append(log, entry) {
  const previous = log.at(-1)?.hash ?? "";
  log.push({ ...entry, hash: digest(previous, entry) });
  return log;
}

// The index of the first entry that does not fit, or -1. `head` is a hash kept somewhere else.
export function verify(log, head) {
  let previous = "";
  for (const [index, entry] of log.entries()) {
    if (entry.hash !== digest(previous, entry)) return index;
    previous = entry.hash;
  }
  return head !== undefined && head !== previous ? log.length : -1;
}

const log = [];
append(log, { at: "09:00", actor: "ana", action: "role.grant", target: "ben", ok: true });
append(log, { at: "09:05", actor: "ben", action: "report.export", target: "payroll", ok: true });
append(log, { at: "09:09", actor: "ana", action: "role.revoke", target: "ben", ok: true });
const head = log.at(-1).hash;

console.log("untouched", verify(log, head));
const edited = log.map((entry, i) => (i === 1 ? { ...entry, target: "holidays" } : entry));
console.log("edited entry", verify(edited, head));
console.log("middle removed", verify([log[0], log[2]], head));
console.log("end cut off, no head", verify(log.slice(0, 2)));
console.log("end cut off, with head", verify(log.slice(0, 2), head));
```

It prints:

```text
untouched -1
edited entry 1
middle removed 1
end cut off, no head -1
end cut off, with head 2
```

The fourth line is the limit of a chain: cutting entries off the end leaves a chain that is still consistent. You notice only if the latest hash is also kept somewhere the same person cannot write. Someone who can rewrite every entry can also recompute every hash, which is the other reason to keep that copy elsewhere.

## Where it breaks in production

- **Written after the change, outside the transaction.** A crash between them leaves a change nobody can explain.
- **Only successes are logged.** Refused attempts are what an investigator looks for first.
- **Secrets and personal data in the entry.** A full request body brings passwords and tokens into a table kept for years. Record the fields that matter, by name.
- **The actor is the service.** A job or a support tool acts for someone. Record both who asked and what acted.
- **Deletion requests.** A person asks to be erased and your log is append only. Store an id, keep names in a table you can clear, and agree retention with whoever owns the legal side.
- **Nobody can read it.** A log without an index by customer, target and time cannot answer a question in an afternoon.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Same database, same transaction | Never out of step | Grows your main database, and a database admin can alter it |
| Separate store through an outbox | Harder to alter, cheaper to keep | Entries arrive late, and delivery must be retried |
| Hash chain | Changes and gaps can be detected | Writers must take turns per chain, so keep one chain per customer |
| Database triggers | Catch writes from any code path | The database does not know the signed in user unless you pass it |

## Interview questions

### How is an audit log different from an application log? (junior)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** It records actions people took, for later proof, with a fixed shape and long retention, and customers may see it. Application logs are for engineers, can be sampled and are kept for a short time.

**Follow-ups**
- Which would you sample?

**Red flags**
- Searching application logs with text patterns as the audit trail.

</details>

### How do you make sure every change has an entry? (mid)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Write both in one transaction, in one data layer function that every write goes through. A test performs each operation and asserts the entry. For another store, an outbox row in the same transaction.

**Follow-ups**
- What about a script run by hand on the database?

**Red flags**
- A fire and forget call after the response.

</details>

### A customer says an export was run that nobody will admit to. What do you need to have recorded? (senior)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The account, how it signed in, the session or API key, the address and client, the time, what was exported and how much, and whether support or automation acted on the user's behalf. Then the sign ins and permission changes around that time, which must be in the same log.

**Follow-ups**
- The API key is shared by a team. What now?

**Red flags**
- Only a user id and a timestamp.

</details>

### An auditor asks how you know the log was not edited. Answer. (staff)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** I say what stops it and what would reveal it. The application role cannot update or delete. Administrators can, so entries are copied to a store with write once retention under different access, and a chain head is kept there and verified on a schedule. I name who could still defeat it, and what process covers that.

**Follow-ups**
- How often is the chain checked, and who is told?

**Red flags**
- "Nobody has access" with no evidence.
- Calling a hash chain proof on its own.

</details>

## Practise

**Exercise.** Give `append` one chain per tenant in a `Map`, and write `verifyAll(chains, heads)` that returns the tenants whose chain fails.

**Expected result.** Editing one tenant's entry reports only that tenant. Removing a whole tenant that has a stored head reports it too.
