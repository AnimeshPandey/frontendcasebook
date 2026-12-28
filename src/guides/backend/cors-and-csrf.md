---
title: "CORS and CSRF"
description: "CORS decides which pages may read an answer. CSRF is another site making your browser send a request. What each protects and what it does not."
order: 41
checked: 2026-12-28
sources:
  - name: "MDN: cross origin resource sharing"
    url: https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS
  - name: "OWASP: CSRF prevention cheat sheet"
    url: https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html
related:
  - backend/sessions-and-cookies
  - backend/jwt-validation
  - backend/api-security-risks
---

## In brief

A browser lets any page send some requests to any site, cookies included where the cookie rules allow. CORS controls whether the sending page may read the answer. For a simple request it does not stop the request from arriving. Stopping forged requests is CSRF protection, and it is your server's job.

## How it works

- **Same origin by default.** A page can read answers from its own origin. A server can allow others with CORS headers.
- **Some requests go straight out.** A GET, HEAD or POST with ordinary headers, such as a form post, is sent without asking.
- **Others are asked about first.** A preflight request asks the server, and the browser sends the real one only if the answer allows it. A JSON content type or an `Authorization` header cause one.
- **Credentials need a named origin.** With cookies, `Access-Control-Allow-Origin` cannot be `*`.
- **CSRF defences.** A token the other site cannot read, the `SameSite` cookie attribute and a check of the `Sec-Fetch-Site` header, used together.

Save this as `preflight.mjs`.

```js
// When does a browser ask the server first? A short version of the rules.
const simpleMethods = ['GET', 'HEAD', 'POST'];
const simpleTypes = ['application/x-www-form-urlencoded', 'multipart/form-data', 'text/plain'];
const safeHeaders = ['accept', 'accept-language', 'content-language', 'content-type'];

function needsPreflight(method, headers = {}) {
  if (!simpleMethods.includes(method)) return true;
  return Object.entries(headers).some(([name, value]) => {
    if (!safeHeaders.includes(name.toLowerCase())) return true;
    return name.toLowerCase() === 'content-type' && !simpleTypes.includes(value.split(';')[0].trim());
  });
}

const requests = [
  ['a form post from any site', 'POST', { 'Content-Type': 'application/x-www-form-urlencoded' }],
  ['a JSON post', 'POST', { 'Content-Type': 'application/json' }],
  ['a delete', 'DELETE', {}],
  ['a get with a token header', 'GET', { Authorization: 'Bearer x' }],
];

for (const [name, method, headers] of requests) {
  console.log(`${needsPreflight(method, headers) ? 'asks first' : 'sends at once'}: ${name}`);
}
```

It prints:

```text
sends at once: a form post from any site
asks first: a JSON post
asks first: a delete
asks first: a get with a token header
```

The form post goes out with no question asked, which is why CORS settings cannot protect against it.

## Where it breaks in production

- **Echoing any origin.** A server that copies the `Origin` header back and allows credentials lets every site read your users' data.
- **CORS as access control.** It binds browsers only. Any other client ignores it.
- **State changed by GET.** A link or an image is enough to trigger it.
- **JSON accepted as plain text.** A server that parses a `text/plain` body as JSON can be posted to from another site without a preflight. Require the right content type.
- **Script on your own page.** Injected script can read tokens and send requests, so XSS defeats CSRF defences.

## Trade-offs

| Defence | Strength | Limit |
|---|---|---|
| Token in each form or header | Does not depend on cookie rules | State and plumbing |
| SameSite cookie | One attribute | Sites on the same registrable domain count as the same site |
| Fetch Metadata check | Simple rule on the server | Needs a fallback for clients that do not send it |
| Require a custom header | Forces a preflight | Only for calls made by script |

## Interview questions

### A request fails with a CORS error. Did the server receive it? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Often yes. For a simple request the browser sends it and blocks the page from reading the answer. With a preflight, only the question arrives if it is refused.

**Follow-ups**

- How would you check?

**Red flags**

- Saying CORS blocks requests from reaching servers.

</details>

### Why does a form on another site still work against you? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A form post is sent without a preflight and can carry cookies. The server must refuse it with a token or a check of where the request came from. SameSite is a second layer.

**Follow-ups**

- Your API takes JSON only. Are you safe?

**Red flags**

- Adding CORS headers as the fix.

</details>

### Design CORS for an API used by your app and by partner sites. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A list of allowed origins matched exactly, credentials only where needed, narrow methods and headers, a Vary header on Origin, and tokens instead of cookies for partners.

**Follow-ups**

- A partner wants a wildcard.

**Red flags**

- Reflecting whatever origin asks.

</details>

### An acquisition puts an untrusted site on a subdomain of yours. What changes? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** SameSite treats it as the same site and it can set cookies for the parent domain. Keep session cookies bound to the host, use tokens signed and tied to the session, refuse requests from origins you do not trust even on the same site, and move the other site to its own domain.

**Follow-ups**

- It cannot move this year.

**Red flags**

- Trusting SameSite alone.

</details>

## Practise

**Exercise.** In `preflight.mjs`, add a request: a POST with `Content-Type: text/plain` whose body holds JSON. Predict what the browser does.

**Expected result.** It sends at once. If your server parses that body as JSON, another site can make the change for your signed in user whenever the browser sends the session cookie with that request.
