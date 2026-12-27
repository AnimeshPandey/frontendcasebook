---
title: OAuth 2.0 and OpenID Connect
description: What each one is for, the authorization code flow with PKCE, the checks a server must make and the mistakes that leak accounts.
order: 11
checked: 2026-12-27
sources:
  - name: "RFC 9700: Best Current Practice for OAuth 2.0 Security"
    url: https://www.rfc-editor.org/rfc/rfc9700.html
  - name: "RFC 7636: Proof Key for Code Exchange"
    url: https://www.rfc-editor.org/rfc/rfc7636.html
  - name: "OpenID Connect Core 1.0"
    url: https://openid.net/specs/openid-connect-core-1_0.html
related:
  - backend/sessions-and-cookies
  - backend/authorization-and-multi-tenancy
---

## In brief

OAuth 2.0 lets one application get limited access to something on a user's behalf without seeing their password. OpenID Connect adds a signed statement of who the user is, the ID token. Use OpenID Connect to sign someone in. An access token alone does not say who is at the keyboard.

## How it works

The authorization code flow, in order:

1. Your app sends the browser to the authorization server with its client id, a redirect address, the scopes, a `state` value and a PKCE challenge.
2. The user signs in there and agrees.
3. The browser comes back to your redirect address with a short lived code and the `state`. Check that the `state` is the one you sent from this browser.
4. Your app exchanges the code, with the PKCE verifier, for tokens.

PKCE ties the code to the app that started the flow. The app makes a random verifier and sends only its hash. A thief who sees the code cannot use it without the verifier.

Save this as `pkce.mjs`:

```js
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

const challengeFor = (verifier) => createHash('sha256').update(verifier).digest('base64url');
const matches = (verifier, challenge) => {
  // RFC 7636: 43 to 128 characters from a small set
  if (typeof verifier !== 'string' || !/^[\w.~-]{43,128}$/.test(verifier)) return false;
  const a = Buffer.from(challengeFor(verifier)), b = Buffer.from(challenge);
  return a.length === b.length && timingSafeEqual(a, b);
};

// the test value from RFC 7636, appendix B
console.log(challengeFor('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'));

const verifier = randomBytes(32).toString('base64url'); // the client keeps this
const challenge = challengeFor(verifier);               // only this goes in the address
console.log('right verifier:', matches(verifier, challenge));
console.log('a stolen code without it:', matches(randomBytes(32).toString('base64url'), challenge));
```

The first line printed is `E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM`, the value RFC 7636 gives for that input.

RFC 9700, the current security practice, requires PKCE for public clients and recommends it for confidential ones, requires exact matching of redirect addresses, forbids the resource owner password grant and advises against the implicit grant. Refresh tokens for public clients must be bound to the sender or rotated.

For an ID token, check the signature against the issuer's keys, then `iss`, `aud`, `exp` and the `nonce` you sent. Identify the user by `iss` plus `sub`, not by email.

## Where it breaks in production

### A redirect address matched loosely

Allowing any path or subdomain lets a code be delivered to a page an attacker controls. Register exact addresses.

### Accounts linked by email

Two providers may return the same email address, and one may not have verified it. Linking on email alone lets someone take over an account.

### An access token used as proof of identity

It says what the bearer may do at one API. A token issued to another app can be presented to yours. Check the audience, and use the ID token to sign in.

### Tokens in places that get copied

Addresses, logs and analytics. Keep tokens on the server where you can, and give the browser a session cookie.

## Trade-offs

| Design | Good at | Watch for |
|---|---|---|
| Tokens in the browser app | No backend of your own | Script injection reads them |
| Backend for the frontend | Tokens stay server side | One more service and cookie handling |
| Long lived refresh tokens | Few sign ins | Theft lasts, so rotate and detect reuse |
| Many scopes at once | One consent screen | Users refuse, and a leak is larger |

## Interview questions

### What is the difference between authentication and authorization, and between OpenID Connect and OAuth? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Authentication is who you are, authorization is what you may do. OAuth grants access, OpenID Connect adds identity on top of it with an ID token.

**Follow-ups**

- Which token does an API check?

**Red flags**

- Using the words as if they meant the same.

</details>

### Why PKCE, if the app already uses HTTPS? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** HTTPS protects the connection, not the places a code passes through: redirects handled by the operating system, browser history, logs. PKCE makes a captured code useless without the verifier. It also stops an attacker from injecting their code into your session, and protects against forged callbacks if you know the server enforces PKCE.

**Follow-ups**

- What is the state parameter for?

**Red flags**

- ’PKCE is only for mobile apps.’

</details>

### Design single sign on for a business product. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Support OpenID Connect and probably SAML, chosen per customer. Pick the tenant before redirecting, then check that the issuer that answers is the one configured for that tenant. With more than one provider you have to stop mix ups: remember which issuer you sent the user to. Plan for just in time creation, removal when an employee leaves, a way in when the customer’s provider is down, and an audit log.

**Follow-ups**

- How does a removed employee lose access within minutes?

**Red flags**

- One global account list keyed by email.

</details>

## Practise

**Exercise.** Write `checkIdToken(claims, expected, now)` for the claims after the signature has been verified, and tests for a wrong issuer, a wrong audience, an extra audience you do not trust, an expired token, a wrong nonce and a missing claim.

**Expected result.** Only the fully matching token passes. Each failure names the claim. The function never looks at email to decide who the user is.
