---
title: "Secrets and encryption of stored data"
description: "Where keys live, how to rotate them without rewriting every row, and what happens when a secret leaks."
order: 32
checked: 2026-12-28
sources:
  - name: "OWASP: Secrets management"
    url: https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html
  - name: "OWASP: Cryptographic storage"
    url: https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html
  - name: "Node.js: crypto"
    url: https://nodejs.org/api/crypto.html
related:
  - backend/jwt-validation
  - backend/ssrf-and-outbound-requests
  - backend/incidents
---

## In brief

A secret is anything that lets its holder act: an API key, a database password, a signing key. In frontend work the rule is that nothing in the bundle is secret. On the server you keep secrets out of code and logs, give each one the fewest rights, and plan for the day one leaks.

Some data you must also encrypt before storing, such as a customer's token for another service. Disk encryption does not help there: anyone who can query the database sees the value.

## How it works

Secrets belong in a secret manager or the platform's encrypted settings, read at start or on demand, with access logged. Each service gets its own, so that one can be revoked without stopping the others and a leak can be traced.

For stored data, **envelope encryption** uses two keys. A new data key encrypts each record. A key encryption key, held elsewhere, encrypts the data key. You store the encrypted data key beside the record. Rotating the key encryption key then means wrapping the small data keys again, not rewriting the data.

Use an authenticated mode such as AES-GCM, which notices changes. You can also bind the ciphertext to its owner, such as the tenant or the row, so that a value copied onto another customer's row does not open.

Rewrapping is for planned rotation. It leaves each data key as it was. If a key has leaked, encrypt the data again with new data keys, and remember that copies already stolen stay readable.

Save this as `envelope.mjs`.

```js
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

function seal(key, plain, context) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv).setAAD(Buffer.from(context));
  const data = Buffer.concat([cipher.update(plain), cipher.final()]);
  return { iv, data, tag: cipher.getAuthTag() };
}

function open(key, box, context) {
  const decipher = createDecipheriv("aes-256-gcm", key, box.iv, { authTagLength: 16 });
  decipher.setAAD(Buffer.from(context)).setAuthTag(box.tag);
  return Buffer.concat([decipher.update(box.data), decipher.final()]);
}

export function encrypt(keys, keyId, plain, context) {
  const dataKey = randomBytes(32);
  return { keyId, wrapped: seal(keys.get(keyId), dataKey, context), box: seal(dataKey, Buffer.from(plain), context) };
}

export function decrypt(keys, record, context) {
  const key = keys.get(record.keyId);
  if (!key) throw new Error(`no key ${record.keyId}`);
  return open(open(key, record.wrapped, context), record.box, context).toString();
}

export function rewrap(keys, record, newId, context) {
  const dataKey = open(keys.get(record.keyId), record.wrapped, context);
  return { ...record, keyId: newId, wrapped: seal(keys.get(newId), dataKey, context) };
}

const keys = new Map([["2026-01", randomBytes(32)], ["2026-12", randomBytes(32)]]);
const attempt = (label, run) => {
  try {
    console.log(label.padEnd(26), run());
  } catch (error) {
    console.log(label.padEnd(26), "refused");
  }
};

const row = encrypt(keys, "2026-01", "crm-token-123", "tenant:acme");
attempt("read own row", () => decrypt(keys, row, "tenant:acme"));
attempt("row copied to tenant zed", () => decrypt(keys, row, "tenant:zed"));
const flipped = Buffer.from(row.box.data);
flipped[0] ^= 1;
const changed = { ...row, box: { ...row.box, data: flipped } };
attempt("one byte changed", () => decrypt(keys, changed, "tenant:acme"));

const rotated = rewrap(keys, row, "2026-12", "tenant:acme");
console.log("data rewritten by rotation", rotated.box !== row.box);
keys.delete("2026-01");
attempt("new wrapping, old key gone", () => decrypt(keys, rotated, "tenant:acme"));
attempt("old copy, old key gone", () => decrypt(keys, row, "tenant:acme"));
```

It prints:

```text
read own row               crm-token-123
row copied to tenant zed   refused
one byte changed           refused
data rewritten by rotation false
new wrapping, old key gone crm-token-123
old copy, old key gone     refused
```

In a real system the key encryption key never enters your process: a key service wraps and unwraps for you.

## Where it breaks in production

- **A secret in the repository.** Deleting it in a new commit leaves it in history. Revoke it first, then clean up.
- **A secret in a log or error report.** A dumped request or environment puts it where many people can read.
- **A build step bakes it into the bundle.** Variables with a public prefix are copied into the JavaScript you ship.
- **Rotation that needs an outage.** Only one value can be valid at a time, so nobody rotates. Accept two during the change.
- **A key deleted too early.** Backups still hold rows wrapped with it, and they can no longer be read.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Environment variables | Simple and everywhere | No access log, easy to dump, changed only by a restart |
| Secret manager | Access control, audit, rotation | A dependency at start, and one more thing to set up |
| Short lived credentials | A leak expires by itself | Your service has to renew them and cope when it cannot |
| Encrypting fields yourself | Database readers see nothing useful | You cannot search or sort on them, and you own the keys |

## Interview questions

### Where do you keep an API key that the frontend needs to call a paid service? (junior)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Not in the frontend. The browser calls my server, which holds the key, checks who is asking, limits how much, and calls the service.

**Follow-ups**
- What about a key the vendor calls publishable?

**Red flags**
- An environment variable that the build copies into the bundle.

</details>

### A key was pushed to a public repository ten minutes ago. What do you do? (mid)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Treat it as used. Revoke it and issue a new one, deploy the new one, then read the provider's logs for calls I did not make. Cleaning the history comes after and does not replace revoking.

**Follow-ups**
- How would you stop the next one?

**Red flags**
- Deleting the commit and calling it done.

</details>

### You store each customer's token for a third party. How? (senior)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Encrypted by the application with envelope encryption, the key encryption key in a key service that only this service may call, each record bound to its tenant, decrypted only at the moment of use and never logged. I can rotate the key without rewriting data and revoke a tenant's token at the source.

**Follow-ups**
- What does an attacker with database access get? With code execution?

**Red flags**
- One key in an environment variable and no plan to change it.

</details>

### A large customer asks to hold their own encryption key. What does it change? (staff)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Their data keys are wrapped by a key in their account, so they can cut off access. I ask what should still work when they do: search, exports, support, backups. Every path that reads plain data needs the key at that moment, so caches and derived stores matter. I also say what it does not give them: while access is granted, my service can read the data.

**Follow-ups**
- What happens when their key service is down?
- Where else did the plain value go?

**Red flags**
- Promising that the vendor can never see the data.

</details>

## Practise

**Exercise.** Each row holds its tenant and its record. Write `rotateAll(keys, rows, newId)` that rewraps every row not yet on `newId`, and can be run again after stopping half way.

**Expected result.** With three rows, stopping after one and running again leaves all three on the new key, rewraps two on the second run, and each still decrypts with its own tenant.
