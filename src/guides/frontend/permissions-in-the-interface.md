---
title: "Permissions in the interface: what to hide, what to disable, what to check"
description: "The screen decides what to offer and the server decides what is allowed. Keep one set of rules, deny by default and say why a control is unavailable."
order: 76
checked: 2026-12-30
sources:
  - name: "OWASP Authorization Cheat Sheet"
    url: https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html
  - name: "OWASP Top 10 2025: Broken Access Control"
    url: https://top10.owasp.org/2025/A01_2025-Broken_Access_Control/
  - name: "RFC 9110, section 15.5.4: 403 Forbidden"
    url: https://www.rfc-editor.org/rfc/rfc9110#name-403-forbidden
  - name: "MDN: aria-disabled"
    url: https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-disabled
cases: [the-delete-button-only-admins-could-see, the-admin-who-was-still-an-admin, one-query-forgot-the-tenant]
book: [96-authorization-in-the-ui, 97-multi-tenant-saas-frontends]
related: [frontend/errors-people-can-recover-from, frontend/forms-that-help]
---

## In brief

Hiding a button helps people. It protects nothing, because anyone can send the request without the button. The server checks every request, and the screen uses the same rules to offer only what will work.

## How it works

### Ask about the action, not the role

`can(user, 'invoice:delete', invoice)` reads the organisation, the role and the state of the thing. `user.role === 'admin'` scattered through components goes wrong the day a second role gains the action, or an admin of one organisation opens another's page.

### Deny by default

An action with no rule is refused. A new screen then fails closed, and someone notices while building it.

### Hide, disable or explain

Hide what a person will never be able to do. Show as unavailable, with the reason, what they could do in another state or by asking someone. A `disabled` button leaves the tab order, so a keyboard user may never find the reason. `aria-disabled="true"` keeps it focusable, and your handler must then ignore the press.

### Permissions change while the page is open

The screen's copy of the rules is a snapshot. Handle a 403 on any action: say what happened, refresh the permissions and keep what the person typed. A server may answer 404 instead of 403 when it should not admit that the item exists.

## Where it breaks in production

- The button is hidden and the endpoint checks nothing.
- Permissions are cached at sign in and a removed admin keeps the controls all day.
- The list is filtered in the browser, so the rows you may not see arrive anyway.
- A client cache is not keyed by organisation and shows the last one after switching.
- The controls appear for a moment before permissions load.

## Trade-offs

- Sending permissions with each item is accurate and larger. Sending a role once is small and goes stale.
- Hidden controls keep screens clean. People then cannot learn that the feature exists or whom to ask.
- Sharing rule code between server and browser stops drift. It also shows your rules to anyone who reads the bundle.

## Interview questions

### Is hiding the delete button enough to stop a user deleting? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** No. The request can be sent from the developer tools or a script. The server must check who is asking and whether they may do that to that item.

**Follow-ups**

- Why hide it at all?
- What status does the server return?

**Red flags**

- Says users do not know how to send requests.
- Disables the button and calls it secure.

</details>

### An admin was demoted an hour ago and still sees admin controls. What should happen? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** Their actions must already fail on the server, which reads the current role. The screen should handle the 403, fetch permissions again and redraw. If the controls must update sooner, refetch on focus or push a change. Never trust a role stored in a long lived token or in local storage.

**Follow-ups**

- What about data already on their screen?
- How long may a token carry a role?

**Red flags**

- Reloads the whole app on a timer and nothing else.
- Trusts the role in the decoded token.

</details>

### Design permissions for a product with custom roles per customer. (senior)

<details>
<summary>Answer</summary>

**Strong answer.** Model actions and resources, with roles as customer defined bundles of actions. Evaluate on the server with the organisation from the session, never from the request body. Send the browser the allowed actions for what it is showing. Deny by default, log refusals, and test with a user from a second organisation.

**Follow-ups**

- How do you show a long table of items with different rights?
- How do you let support staff look without acting?

**Red flags**

- Hardcodes role names in components.
- Takes the organisation id from a form field.

</details>

### How would you find where an existing app forgets to check? (staff)

<details>
<summary>Answer</summary>

**Strong answer.** List every route and mutation and ask which check guards each, preferably by making the check a required part of declaring a route so that omissions fail. Run the suite as a user of another organisation: every item request should answer 404 or 403, and every list should come back without the first organisation's rows. Watch refusal rates for both gaps and abuse.

**Follow-ups**

- What do you fix first?
- How do you stop it returning?

**Red flags**

- Relies on code review alone.
- Audits only the screens.

</details>

## Practise

**Exercise.** Predict all six lines. Save as `can.mjs` and run `node can.mjs`.

```js
// One set of rules, asked by the screen and asked again by the server.
const RULES = {
  'invoice:read': (user, invoice) => user.org === invoice.org,
  'invoice:manage': (user, invoice) => user.org === invoice.org && user.role === 'admin',
  'invoice:delete': (user, invoice) => can(user, 'invoice:manage', invoice) && invoice.status === 'draft',
};
const can = (user, action, item) => RULES[action]?.(user, item) ?? false; // no rule means no

function deleteControl(user, invoice) {
  if (!can(user, 'invoice:read', invoice)) return 'page not found';
  if (can(user, 'invoice:delete', invoice)) return 'Delete';
  if (can(user, 'invoice:manage', invoice)) return 'Delete, unavailable: only drafts can be deleted';
  return 'no button';
}
function server(user, invoice) {
  if (!can(user, 'invoice:read', invoice)) return 404; // do not confirm that it exists
  return can(user, 'invoice:delete', invoice) ? 204 : 403;
}

const draft = { org: 'acme', status: 'draft' };
const sent = { org: 'acme', status: 'sent' };
const admin = { org: 'acme', role: 'admin' };
const member = { org: 'acme', role: 'member' };
const stranger = { org: 'globex', role: 'admin' };

console.log('1.', deleteControl(admin, draft));
console.log('2.', deleteControl(admin, sent));
console.log('3.', deleteControl(member, draft));
console.log('4.', deleteControl(stranger, draft));
console.log('5.', server(member, draft), server(stranger, draft), server(admin, draft));
console.log('6.', can(admin, 'invoice:export', draft));
```

**Expected result.** `1. Delete`. `2. Delete, unavailable: only drafts can be deleted`: the person could in another state, so say why. `3. no button`. `4. page not found` for an admin of another organisation. `5. 403 404 204`: a member is refused, a stranger is not told the item exists, the admin succeeds. `6. false`, because no rule means no.
