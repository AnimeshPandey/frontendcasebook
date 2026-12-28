---
title: "Validating a JWT"
description: "What a server must check before it believes a token, and why a good signature is only the first of those checks."
order: 31
checked: 2026-12-28
sources:
  - name: "RFC 8725: JSON Web Token best current practices"
    url: https://www.rfc-editor.org/rfc/rfc8725.html
  - name: "RFC 9068: JWT profile for OAuth access tokens"
    url: https://www.rfc-editor.org/rfc/rfc9068.html
  - name: "RFC 7519: JSON Web Token"
    url: https://www.rfc-editor.org/rfc/rfc7519.html
  - name: "RFC 7517: JSON Web Key"
    url: https://www.rfc-editor.org/rfc/rfc7517.html
  - name: "Node.js: crypto"
    url: https://nodejs.org/api/crypto.html
related:
  - backend/oauth-and-oidc
  - backend/sessions-and-cookies
  - backend/authorization-and-multi-tenancy
---

## In brief

A signed JSON Web Token (JWT) is three base64url parts: a header, a set of claims and a signature. Anyone can read the first two. A frontend often decodes one to show a name, which is fine for display. A server that decides what someone may do has to verify it first.

A good signature says who wrote the token. It does not say the token is meant for you, is still valid, or is the kind of token you expect.

## How it works

The issuer signs with a private key and publishes public keys as a JSON Web Key set. The header's `kid` says which key signed. Your server then checks, in this order:

1. The algorithm is one you allow. Your code chooses it. The token only has to match.
2. The key named by `kid` is one you already hold for this issuer.
3. The signature is good.
4. `iss` is the issuer, `aud` is you, and `exp` is in the future.
5. The type is the one you expect, so an ID token cannot be used as an access token.

Save this as `jwt.mjs`.

```js
import { generateKeyPairSync, sign, verify } from "node:crypto";

const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
const decode = (part) => JSON.parse(Buffer.from(part, "base64url"));

export function check(token, { keys, issuer, audience, now }) {
  if (!issuer || !audience) throw new Error("issuer and audience are required");
  const parts = String(token).split(".");
  if (parts.length !== 3) return "not a signed token";
  let header, claims;
  try {
    header = decode(parts[0]);
    claims = decode(parts[1]);
  } catch {
    return "unreadable";
  }
  if (header?.alg !== "RS256") return "algorithm not allowed";
  if (!["at+jwt", "application/at+jwt"].includes(String(header.typ).toLowerCase())) return "not an access token";
  const key = keys.get(header.kid);
  if (!key) return "unknown key";
  if (key.asymmetricKeyType !== "rsa") return "wrong kind of key";
  const signed = Buffer.from(`${parts[0]}.${parts[1]}`);
  if (!verify("sha256", signed, key, Buffer.from(parts[2], "base64url"))) return "bad signature";
  if (claims?.iss !== issuer) return "wrong issuer";
  // claims is an object from here on, because it has the right issuer
  if (![claims.aud].flat().includes(audience)) return "wrong audience";
  if (!(typeof claims.exp === "number" && claims.exp > now)) return "expired";
  return "ok";
}

const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const good = { iss: "https://login.example.com", aud: "orders-api", exp: 2000, sub: "u7" };

function issue(claims = good, header = {}) {
  const head = encode({ alg: "RS256", typ: "at+jwt", kid: "k1", ...header });
  const body = encode(claims);
  const signature = sign("sha256", Buffer.from(`${head}.${body}`), privateKey).toString("base64url");
  return `${head}.${body}.${signature}`;
}

const rules = { keys: new Map([["k1", publicKey]]), issuer: good.iss, audience: "orders-api", now: 1000 };
const show = (label, token) => console.log(label.padEnd(22), check(token, rules));
const [head, , signature] = issue().split(".");

show("good", issue());
show("claims edited", `${head}.${encode({ ...good, sub: "admin" })}.${signature}`);
show("alg set to none", `${encode({ alg: "none", typ: "at+jwt" })}.${encode(good)}.`);
show("ID token", issue(good, { typ: "JWT" }));
show("key we do not hold", issue(good, { kid: "k9" }));
show("for another API", issue({ ...good, aud: "billing-api" }));
show("no expiry", issue({ iss: good.iss, aud: good.aud }));
```

It prints:

```text
good                   ok
claims edited          bad signature
alg set to none        algorithm not allowed
ID token               not an access token
key we do not hold     unknown key
for another API        wrong audience
no expiry              expired
```

Use a maintained library in production. This is here so that you can see each check refuse something. It leaves out fetching and caching the key set, `nbf`, clock tolerance and encrypted tokens. It ignores the `crit` header and accepts a loosely encoded signature, so never use the token text as a revocation key. The `at+jwt` type is what RFC 9068 gives OAuth access tokens. Not every issuer sets it, so check what yours sends.

## Where it breaks in production

- **Decode instead of verify.** A helper that only decodes returns the claims of any string shaped like a token.
- **The token picks the algorithm.** `none`, or a public key used as an HMAC secret, gets through code that believes the header.
- **The key comes from the token.** Following a `jku` or `x5u` URL in the header lets the sender supply the key, and makes your server fetch any address.
- **No audience check.** A token for one service of the same issuer works on another.
- **Keys rotate and the cache does not.** New tokens fail until a restart. Refetch on an unknown `kid`, and limit how often, so that junk tokens cannot make you hammer the issuer.
- **Logout does nothing.** A signed token stays good until it expires. Keep lifetimes short, or check a revocation list for the actions that cannot wait.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Verify signed tokens yourself | No call to the issuer per request | Revocation waits for expiry |
| Ask the issuer about each token | Revocation is immediate | Latency, and the issuer becomes part of every request |
| Short lifetime with refresh tokens | A stolen token expires soon | More moving parts in the client |
| Session cookie instead | Delete the row and the user is out | A lookup per request, and shared storage |

## Interview questions

### Is it safe to read the user's role from a JWT in the browser? (junior)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** For what to show, yes. For what to allow, no. Anyone can edit what runs in their browser, so the server verifies the token and checks the permission on every request.

**Follow-ups**
- What can someone read in a token that leaks?

**Red flags**
- Saying the claims are secret because they look scrambled.

</details>

### What do you check besides the signature? (mid)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** That the algorithm is one I chose, the key belongs to the issuer, the issuer and audience are right, it has not expired, and it is the right kind of token. Then authorization: the token says who, and my code still decides whether they may.

**Follow-ups**
- Why check the audience if you trust the issuer?
- How much clock difference do you allow?

**Red flags**
- Stopping at "the signature is valid".

</details>

### After a key rotation, some requests fail with 401 for an hour. Why? (senior)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The servers cached the old key set, so tokens signed with the new key name a `kid` they do not know. I refetch when a `kid` is unknown, at a limited rate, and the issuer should publish the new key before it signs with it and keep the old one until its tokens expire.

**Follow-ups**
- What if the key set endpoint is down?
- How would you test a rotation?

**Red flags**
- Fetching the key set on every request.
- Skipping verification when the fetch fails.

</details>

### Design sign out for a system that uses JWTs across many services. (staff)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** I ask how fast sign out must take effect and for which actions. Short access tokens plus revocable refresh tokens cover most of it, with a stated window. For the actions that cannot wait, services check a revocation list or a session version that is pushed to them. I say what happens when that list cannot be reached.

**Follow-ups**
- How big does the list get, and when can entries be dropped?
- Which actions would you fail closed?

**Red flags**
- Claiming that deleting the token in the browser signs the user out everywhere.

</details>

## Practise

**Exercise.** Add an `nbf` (not before) check with 30 seconds of clock tolerance, used for `exp` as well.

**Expected result.** At `now: 1000`, a token with `nbf: 1020` is accepted and one with `nbf: 1040` is refused. A token with `exp: 980` is accepted and `exp: 960` is refused.
