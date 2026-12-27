---
title: Sessions and cookies on the server
description: How a server remembers who you are, which cookie attributes do what, when to change the session id and how logout really works.
order: 10
checked: 2026-12-27
sources:
  - name: "OWASP: Cross-Site Request Forgery Prevention Cheat Sheet"
    url: https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html
  - name: "MDN: Set-Cookie"
    url: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie
  - name: "OWASP: Session Management Cheat Sheet"
    url: https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html
  - name: "RFC 9700: Best Current Practice for OAuth 2.0 Security"
    url: https://www.rfc-editor.org/rfc/rfc9700.html
related:
  - backend/oauth-and-oidc
  - backend/authorization-and-multi-tenancy
---

## In brief

HTTP does not remember anything between requests. After login the server gives the browser something to send back, usually a random session id in a cookie, and keeps the facts about that session itself. Whoever holds the id is that user, so most of the work is keeping it from being read, sent elsewhere or reused.

## How it works

The browser stores the cookie and attaches it to matching requests. Its attributes decide when.

| Attribute | Effect |
|---|---|
| `HttpOnly` | Page scripts cannot read it. They can still make requests that carry it |
| `Secure` | Sent over HTTPS only (browsers make an exception for localhost) |
| `SameSite=Strict` or `Lax` | Limits sending on requests started by other sites |
| `Path`, `Domain` | Which requests get it |
| `Max-Age` or `Expires` | How long the browser keeps it |

The `__Host-` name prefix makes the browser insist on `Secure`, `Path=/` and no `Domain`, so another subdomain cannot set it. Say `SameSite` explicitly: not every browser assumes `Lax` when it is missing.

Save this as `session.mjs`. A `Map` stands for the session store.

```js
import { randomBytes } from 'node:crypto';

const sessions = new Map();
const newId = () => randomBytes(32).toString('base64url');
const cookie = (id, maxAge) => `__Host-session=${id}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`;

const start = () => { const id = newId(); sessions.set(id, { userId: null }); return id; };
// a new id at login, so an id planted or seen before login is worthless afterwards
const login = (oldId, userId) => { sessions.delete(oldId); const id = newId(); sessions.set(id, { userId }); return id; };
const logout = (id) => sessions.delete(id);

const before = start();
const after = login(before, 'u1');
console.log('old id still works:', sessions.has(before), '| id changed:', before !== after, '| length:', after.length);
logout(after);
console.log('after logout on the server:', sessions.has(after));
console.log(cookie('…', 3600));
```

The id is replaced at login, and should be again on any change of privilege, so one that was planted or seen beforehand is useless afterwards. Logout deletes the session on the server, which is what ends it.

**Cookie session or signed token?** With a server side session, each request looks the id up, and deleting it logs the user out at once. With a signed token the server can check it without a lookup, and cannot take it back before it expires unless it keeps a list, which is a lookup again.

## Where it breaks in production

### Cross site request forgery

The browser attaches cookies by itself, so another site can cause a request that carries them. `SameSite` helps, but a sibling subdomain counts as the same site. For state changing requests use a token the other site cannot read, or your framework’s CSRF protection. Checking the `Origin` header adds a second layer. Never change state on GET.

### A token in local storage

Any script on the page can read it, including one injected through a single mistake. An `HttpOnly` cookie cannot be copied out that way, though injected script can still act while the page is open.

### Logout that only clears the browser

Removing the cookie does nothing to a copy somebody else holds. End the session on the server, and offer "sign out everywhere" by deleting all sessions of a user.

### Sessions that never end

Set an idle timeout and an absolute one. Require the password or a second factor again before the few actions that matter.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Server side session | Instant revocation, small cookie | A shared store on every request |
| Signed self contained token | No lookup | Revocation needs a list or a short life |
| `SameSite=Strict` | Strongest of the three | A link from another site arrives signed out |
| Short lifetimes | Less damage from theft | Users sign in more often |

## Interview questions

### Where do you keep the session token in a web app? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** In a cookie with `HttpOnly`, `Secure` and an explicit `SameSite`, not in local storage. Say what each protects against and what it does not.

**Follow-ups**

- Can injected script still do harm with an HttpOnly cookie?

**Red flags**

- ’HttpOnly prevents XSS.’

</details>

### How do you log a user out of all devices? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Keep sessions per user on the server and delete them all. With self contained tokens, keep them short lived, revoke the refresh tokens, and if access must end at once, check a per user version or a deny list on each request.

**Follow-ups**

- What does that lookup cost, and where would you cache it?

**Red flags**

- Deleting the cookie in the current browser and calling it done.

</details>

### Compare sessions and JWTs for a multi service product. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Start from revocation, how many services must verify, and who can hold a signing key. A common design is an opaque session at the edge and short lived signed tokens between services. Name the failure of each: a session store outage stops everyone, a leaked signing key forges anyone.

**Follow-ups**

- How do you rotate the signing key without downtime?

**Red flags**

- Choosing JWT because it is stateless, then adding a lookup on every request.

</details>

## Practise

**Exercise.** Add an idle timeout of 30 minutes and an absolute timeout of 12 hours to `session.mjs`. Pass the current time into each function so the test does not have to wait, and raise the cookie’s `Max-Age` to match, since the sample’s cookie lasts one hour.

**Expected result.** A session used every 29 minutes stays alive until 12 hours, then ends. One left for 31 minutes ends at once. Neither depends on the browser keeping the cookie.
