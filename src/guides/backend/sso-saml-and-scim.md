---
title: "Enterprise sign-on: SAML and SCIM"
description: "How a customer signs their staff in to your product and switches them off again, and the checks that make a sign-on response safe to trust."
order: 43
checked: 2026-12-28
sources:
  - name: "OWASP: SAML security cheat sheet"
    url: https://cheatsheetseries.owasp.org/cheatsheets/SAML_Security_Cheat_Sheet.html
  - name: "OASIS: SAML 2.0 technical overview"
    url: https://docs.oasis-open.org/security/saml/Post2.0/sstc-saml-tech-overview-2.0.html
  - name: "RFC 7643: SCIM core schema"
    url: https://www.rfc-editor.org/rfc/rfc7643.html
  - name: "RFC 7644: SCIM protocol"
    url: https://www.rfc-editor.org/rfc/rfc7644.html
related:
  - backend/oauth-and-oidc
  - backend/sessions-and-cookies
  - backend/authorization-and-multi-tenancy
  - backend/audit-logs
  - fde/connecting-customer-systems
---

## In brief

Large customers want one place to manage who can use what. Single sign-on lets their identity provider vouch for a person. SCIM lets it create, change and switch off accounts in your product. You need both, because signing in and being removed are separate events.

## How it works

- **The parts.** The customer runs the identity provider. Your product is the service provider.
- **SAML.** The provider sends a signed XML assertion through the browser, saying who the person is, for which service and until when. OpenID Connect does a similar job with signed JSON.
- **Checks.** Signature by the key you were given, audience, time window, a match with a request this browser started, used once, the right issuer and destination, and no second use.
- **SCIM.** A REST interface for users and groups. The customer's system calls yours.
- **Switching off.** A user has an `active` value. Setting it to false must end what that person can do, including open sessions and tokens. A delete request must end access too.

Save this as `assert.mjs`.

```js
// What a service provider checks before it trusts a sign-on response.
// A real library verifies the XML signature. Here its answer is given.
const ours = 'https://app.example/saml';
const asked = new Set(['req-7', 'req-8']);
const seen = new Set();

function accept(response, now) {
  if (!response.signatureValid) return 'refused: signature';
  if (response.audience !== ours) return 'refused: meant for another service';
  if (now >= response.notOnOrAfter) return 'refused: expired';
  if (!asked.has(response.inResponseTo)) return 'refused: we did not ask';
  if (seen.has(response.id)) return 'refused: used before';
  seen.add(response.id);
  return `signed in: ${response.user}`;
}

const good = { id: 'a1', user: 'mira', signatureValid: true, audience: ours, notOnOrAfter: 300, inResponseTo: 'req-7' };
console.log(accept(good, 100));
console.log(accept(good, 101));
console.log(accept({ ...good, id: 'a2', audience: 'https://other.example' }, 100));
console.log(accept({ ...good, id: 'a3' }, 900));
console.log(accept({ ...good, id: 'a4', inResponseTo: 'req-99' }, 100));

// The directory switches a person off. Their session is still open.
const users = new Map([['u1', { active: true }]]);
const sessions = new Map([['s1', 'u1']]);
users.get('u1').active = false;
console.log(`session check alone: ${sessions.has('s1')}`);
console.log(`session and user check: ${users.get(sessions.get('s1'))?.active === true}`);
```

It prints:

```text
signed in: mira
refused: used before
refused: meant for another service
refused: expired
refused: we did not ask
session check alone: true
session and user check: false
```

Each refusal is a separate check. The sample keeps one list of requests to stay short. In your product, tie each request to the browser that started it and remove it once answered. The last two lines show why switching a user off has to reach their sessions.

## Where it breaks in production

- **Writing the XML checks yourself.** Signature wrapping tricks code into reading a part that was not signed. Use a maintained library and keep it updated.
- **Trusting the key inside the message.** Verify with the key you got from the customer in advance.
- **Matching accounts by email alone.** A provider can assert an address that belongs to another tenant. Tie each identity to the connection it came from.
- **Sessions that outlive removal.** The sample shows it: the session is still there after the account is off.
- **Certificates that expire.** Watch the date and let an administrator add the next key before the change.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| SAML | Long used in enterprises | XML is easy to get wrong |
| OpenID Connect | JSON and simpler libraries | Some customers only offer SAML |
| SCIM | Removal arrives without a sign in | An interface to build and support |
| Create accounts at first sign in | No provisioning to set up | Nobody is removed |

## Interview questions

### Why is single sign-on not enough to remove access? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** It acts when someone signs in. A person removed from the directory may still have a session or a token in your product. Provisioning must end sessions and revoke tokens and keys. Short lifetimes only narrow the gap.

**Follow-ups**

- How short?

**Red flags**

- Saying they cannot log in, so it is fine.

</details>

### What do you verify in a SAML response? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Signature with a key configured in advance, issuer, audience, recipient, time limits, that it answers a request of yours, and that the assertion was not used before.

**Follow-ups**

- The provider starts the sign in itself.

**Red flags**

- Decoding it and reading the email.

</details>

### A customer asks for SCIM. Design it. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Users and groups with filtering and PATCH, a token per customer limited to that customer, your own ID beside their external ID, removal that ends sessions and keys, safe repeats, and an audit record of every change.

**Follow-ups**

- They send the same create twice.

**Red flags**

- Deleting the user's data as the meaning of inactive.

</details>

### How do you support many customers' providers without weakening any of them? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Separate settings and keys per tenant, pick the connection by a verified domain or a tenant address, never let one tenant assert another's users, self service setup with a test step, and a way back in if the connection breaks.

**Follow-ups**

- Two tenants share an email domain.

**Red flags**

- One shared callback that trusts whatever arrives.

</details>

## Practise

**Exercise.** In `assert.mjs`, remove the line that records the assertion ID. Predict which line of output changes.

**Expected result.** The second line becomes `signed in: mira`. Anyone who captured the response could use it again until it expires.
