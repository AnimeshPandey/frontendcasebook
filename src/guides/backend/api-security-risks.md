---
title: "The OWASP API risks, for people who build APIs"
description: "The ten risks in plain words, and a test that tries every route as every kind of caller."
order: 34
checked: 2026-12-28
sources:
  - name: "OWASP: API Security Top 10, 2023"
    url: https://api-security.owasp.org/editions/2023/en/0x11-t10/
  - name: "OWASP: Authorization cheat sheet"
    url: https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html
  - name: "OWASP: Mass Assignment cheat sheet"
    url: https://cheatsheetseries.owasp.org/cheatsheets/Mass_Assignment_Cheat_Sheet.html
related:
  - backend/authorization-and-multi-tenancy
  - backend/server-validation
  - backend/ssrf-and-outbound-requests
---

## In brief

OWASP keeps a list of the ten most serious risks for APIs. The current edition is from 2023. Three of the ten are about authorization: which records, which fields and which functions a caller may use.

A frontend developer has one head start here. You already know that anything the page hides can still be requested.

## How it works

| Risk | In plain words | First defence |
|---|---|---|
| Object level authorization | I change the id and read your record | Check the owner in the query |
| Authentication | I become you | A proven library, limits on guessing, short lived tokens |
| Object property level authorization | I send or receive a field I should not | A list of fields in and out |
| Resource consumption | I ask for so much that it hurts or costs | Limits on size, rate, time and spend |
| Function level authorization | I call the admin route | Deny by default, check the role on the server |
| Sensitive business flows | I buy every ticket with a script | Rules for the flow, not only for the request |
| Server side request forgery | I make your server fetch for me | Allow listed destinations |
| Misconfiguration | A default, a debug page or an open bucket | The same hardened setup everywhere |
| Inventory | The old version is still running | Know every host and version, and retire them |
| Unsafe consumption of APIs | You trust a partner's reply | Validate it like user input |

Authorization bugs are hard to see in review, because the faulty code looks like working code. What is missing is a line. A table of who may do what, run as a test against every route, finds missing lines.

Save this as `audit.mjs`.

```js
// A toy API with two customers, and a test that tries every route as every caller.
const orders = { 1: { tenant: "acme", total: 40 } };

const routes = {
  "GET order": ({ user, order }) => (user && order.tenant === user.tenant ? 200 : 404),
  "GET receipt": ({ user }) => (user ? 200 : 401), // the mistake
  "DELETE order": ({ user, order }) => {
    if (!user || order.tenant !== user.tenant) return 404;
    return user.role === "admin" ? 204 : 403;
  },
};

const callers = {
  nobody: null,
  "acme member": { tenant: "acme", role: "member" },
  "acme admin": { tenant: "acme", role: "admin" },
  "zed admin": { tenant: "zed", role: "admin" },
};

// Who may succeed on acme's order. Everyone else must not.
const allowed = {
  "GET order": ["acme member", "acme admin"],
  "GET receipt": ["acme member", "acme admin"],
  "DELETE order": ["acme admin"],
};

export async function audit() {
  const problems = [];
  for (const [route, handler] of Object.entries(routes)) {
    if (!allowed[route]) {
      problems.push(`${route}: no rule written`);
      continue;
    }
    for (const [name, user] of Object.entries(callers)) {
      const succeeded = (await handler({ user, order: orders[1] })) < 300; // handlers may be async
      if (succeeded !== allowed[route].includes(name)) {
        problems.push(`${route} as ${name}: ${succeeded ? "allowed" : "refused"}`);
      }
    }
  }
  return problems;
}

console.log((await audit()).join("\n"));
routes["GET export"] = () => 200; // someone adds a route and forgets the table
console.log((await audit()).at(-1));
```

It prints:

```text
GET receipt as zed admin: allowed
GET export: no rule written
```

The last line is the important habit. A new route fails the test until somebody writes down who may use it. In a real service, take the route list from the router itself, so that it cannot be left out by hand.

## Where it breaks in production

- **The check is on one route of several.** The page view is guarded, and the export, the receipt and the bulk endpoint are not.
- **A role is mistaken for ownership.** An admin of one customer is not an admin of another.
- **The list leaks what the detail hides.** Search, counts and autocomplete need the same filter.
- **Old versions stay up.** The fix went into `v2`. `v1` still answers.
- **Limits count requests and ignore cost.** One request that asks for a huge page, a large export or a thousand model calls is one request.
- **A partner's data is trusted.** It arrives over a signed connection and still contains a script tag.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Checks in each handler | Easy to read | One forgotten line is a leak |
| Central policy layer | One place to review | Needs the record, so more plumbing |
| Database row rules | Covers queries the code forgot | Harder to test and to debug |
| 404 for other people's records | Does not confirm they exist | Support cannot tell a typo from a refusal without logs |
| Strict limits | Cheaper abuse handling | Some honest heavy users hit them |

## Interview questions

### The button is hidden from members. Is the action protected? (junior)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** No. Anyone can send the request. The server has to check who is calling and what they may do. Hiding the button only makes the screen clearer.

**Follow-ups**
- How would you prove it to a colleague?

**Red flags**
- Relying on the route guard in the frontend.

</details>

### Review this: the handler loads an invoice by the id in the path. (mid)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** It needs the caller's account in the query, so that another account's invoice is simply not found. Random ids make guessing harder and do not replace the check. I add a test that asks for another account's invoice.

**Follow-ups**
- What status do you return, and why?

**Red flags**
- Fixing it by switching to UUIDs.

</details>

### How do you stop this class of bug across sixty endpoints? (senior)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Deny by default. Data access that cannot be called without the tenant. A test that walks every registered route as each kind of caller and fails when a route has no rule. Then review of the rules, which is shorter than review of the code.

**Follow-ups**
- How do you handle routes that are meant to be public?
- What about background jobs?

**Red flags**
- A checklist in a wiki as the only control.

</details>

### You have one quarter to improve API security. Where do you start? (staff)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** First an inventory of what is exposed and what data each route returns. Then rank by harm, which usually puts authorization on sensitive records first. Fix at the shared layer so new code inherits it, add logging that would show abuse, and agree an owner for each service. I report what is covered and what is not.

**Follow-ups**
- How do you show progress to people who do not read code?

**Red flags**
- Buying a scanner and calling it done.

</details>

## Practise

**Exercise.** Add a caller `zed member`. Add a rule to `audit` that a caller from another tenant must get `404`, never `403`. Then change the delete route to check the role before the tenant.

**Expected result.** The audit reports that `zed member` got `403` on `DELETE order`, which tells them that the order exists. With the checks in the original order, that line is gone.
