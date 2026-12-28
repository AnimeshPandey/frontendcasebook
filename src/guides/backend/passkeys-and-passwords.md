---
title: "Passkeys and passwords on the server"
description: "What to store, and every check a server makes before it believes a passkey sign-in."
order: 35
checked: 2026-12-28
sources:
  - name: "W3C: Web Authentication, Level 3"
    url: https://www.w3.org/TR/webauthn-3/
  - name: "OWASP: Password Storage cheat sheet"
    url: https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
  - name: "Node.js: crypto"
    url: https://nodejs.org/docs/latest-v24.x/api/crypto.html
related:
  - backend/sessions-and-cookies
  - backend/oauth-and-oidc
  - backend/api-security-risks
---

## In brief

For a password, the server stores a slow, salted hash and hopes the user did not reuse it. For a passkey it stores a **public key**, which is no use to a thief on its own, and checks a signature.

The browser half of passkeys is a few calls. The security is in what your server verifies.

## How it works

**Passwords.** Hash with an algorithm built to be slow and to use memory. OWASP asks for Argon2id with at least 19 MiB of memory, 2 passes and 1 lane, or scrypt where Argon2id is not available. Each password gets its own random salt. Keep the settings beside the hash, so that you can raise them later and rehash at the next sign in.

**Passkeys.** The server sends a random challenge. The authenticator signs, with a private key it never shows, over some data about the request and the hash of what the browser saw: the type, the challenge and the origin. The server then checks, among other things:

1. The type is `webauthn.get`.
2. The challenge is the one this session was given, used once.
3. The origin is one you expect.
4. The hash of your site's identifier matches.
5. The user was present, and verified if you require it.
6. The signature verifies with the stored public key.

Save this as `signin.mjs`. It needs Node 24.7 or later for Argon2.

```js
import { argon2Sync, createHash, generateKeyPairSync, randomBytes, sign, timingSafeEqual, verify } from "node:crypto";

// Passwords: slow, salted, and the settings stored with the result.
const settings = { parallelism: 1, memory: 19456, passes: 2, tagLength: 32 };
const derive = (password, stored) =>
  argon2Sync("argon2id", { message: password, nonce: stored.salt, ...stored.settings });
export function hashPassword(password) {
  const stored = { salt: randomBytes(16), settings };
  return { ...stored, hash: derive(password, stored) };
}
export const checkPassword = (password, stored) => timingSafeEqual(derive(password, stored), stored.hash);

// Passkeys: a public key, and a signature over what the browser saw.
const sha256 = (data) => createHash("sha256").update(data).digest();
const RP_ID = "example.com";
const ORIGIN = "https://example.com";

export function verifySignIn(credential, session, { clientDataJSON, authenticatorData, signature }) {
  const expected = session.challenge;
  delete session.challenge; // one challenge, one try
  const client = JSON.parse(clientDataJSON);
  if (client.type !== "webauthn.get") return "wrong type";
  if (!expected || client.challenge !== expected) return "unknown or used challenge";
  if (client.origin !== ORIGIN) return "wrong origin";
  if (client.crossOrigin === true) return "inside another site's frame";
  if (!authenticatorData.subarray(0, 32).equals(sha256(RP_ID))) return "wrong site id";
  const flags = authenticatorData[32];
  if (!(flags & 0x01)) return "user not present";
  if (!(flags & 0x04)) return "user not verified"; // this site requires it
  const signed = Buffer.concat([authenticatorData, sha256(clientDataJSON)]);
  if (!verify("sha256", signed, credential.publicKey, signature)) return "bad signature";
  return "signed in";
}

// A stand in for the browser and the authenticator.
const real = generateKeyPairSync("ec", { namedCurve: "P-256" });
const other = generateKeyPairSync("ec", { namedCurve: "P-256" });
function authenticate(challenge, { origin = ORIGIN, key = real.privateKey } = {}) {
  const clientDataJSON = Buffer.from(JSON.stringify({ type: "webauthn.get", challenge, origin }));
  const authenticatorData = Buffer.concat([sha256(RP_ID), Buffer.from([0x05, 0, 0, 0, 0])]);
  const signature = sign("sha256", Buffer.concat([authenticatorData, sha256(clientDataJSON)]), key);
  return { clientDataJSON, authenticatorData, signature };
}

const credential = { publicKey: real.publicKey };
const newSession = () => ({ challenge: randomBytes(32).toString("base64url") });
const attempt = (label, options) => {
  const session = newSession();
  console.log(label.padEnd(18), verifySignIn(credential, session, authenticate(session.challenge, options)));
};

attempt("the real user");
attempt("look alike site", { origin: "https://examp1e.com" });
attempt("another key", { key: other.privateKey });
const session = newSession();
const response = authenticate(session.challenge);
verifySignIn(credential, session, response);
console.log("replayed response".padEnd(18), verifySignIn(credential, session, response));

const a = hashPassword("correct horse battery staple");
const b = hashPassword("correct horse battery staple");
console.log("password right".padEnd(18), checkPassword("correct horse battery staple", a));
console.log("password wrong".padEnd(18), checkPassword("Tr0ub4dor&3", a));
console.log("same hash twice".padEnd(18), a.hash.equals(b.hash));
```

It prints:

```text
the real user      signed in
look alike site    wrong origin
another key        bad signature
replayed response  unknown or used challenge
password right     true
password wrong     false
same hash twice    false
```

In a real browser the look alike site could not use this passkey at all, because a passkey is tied to your site's identifier. The origin check on the server is a second wall. Use a maintained library for production: registration, key formats and the rest of the steps are longer than this.

Authenticators may also send a signature counter. If either the new or the stored counter is above zero, the new one should be higher. If it is not, the specification calls that a signal that the key may have been copied, and not proof.

The sample starts after you have found the credential by its id and checked whose it is, and it skips the backup flags. It hashes passwords with the blocking call to stay short. On a real server use the asynchronous `argon2`, so that other requests keep moving.

## Where it breaks in production

- **The challenge is not tied to the session or not spent.** A captured response works again.
- **The origin check is loose.** A test such as "ends with `example.com`" accepts `badexample.com`.
- **One passkey, no way back.** The phone is lost. Offer more than one passkey and a recovery path that is not much weaker than the front door.
- **Recovery is the real login.** An emailed link that removes all passkeys makes the account as safe as the mailbox.
- **A fast hash for passwords.** SHA-256 lets an attacker guess very quickly. Salting does not change that.
- **Slow hashing as a denial of service.** Each attempt costs you memory and time too. Limit attempts before hashing.
- **The sign in reveals who has an account.** Different messages or timings for unknown users.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Passwords only | Everyone understands them | Reuse, phishing and a database worth stealing |
| Passkeys added beside passwords | Easier adoption | The password is still the weak door |
| Passkeys only | No password to phish or leak | Recovery and device changes need real design |
| An identity provider | Their team handles all of it | Cost, dependence and their outages |
| Require user verification | The device checks a face, finger or PIN | Some security keys then ask for a PIN |

## Interview questions

### Why is a salted SHA-256 not enough for passwords? (junior)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** It is fast, so someone with the database can try an enormous number of guesses. Salt stops precomputed tables and makes equal passwords look different. It does not slow guessing. Use Argon2id or another slow algorithm.

**Follow-ups**
- Where is the salt stored?

**Red flags**
- "We encrypt the passwords."

</details>

### Why can a passkey not be phished the way a password can? (mid)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The browser will only use a passkey on the site it was made for, and what is signed includes the origin. A look alike page gets nothing it can use on the real one. The user has nothing to type.

**Follow-ups**
- Which attacks remain?

**Red flags**
- Saying it is because biometrics are sent to the server.

</details>

### Walk through what your server checks on a passkey sign in. (senior)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The credential belongs to the account, the type, a single use challenge from this session, the origin, the site identifier hash, the presence and verification flags, then the signature with the stored key. I note the counter. Then I start a new session.

**Follow-ups**
- Which bytes do you hash for the client data?
- What changes for registration?

**Red flags**
- Parsing and reserialising the client data before hashing it.

</details>

### Plan moving two million password users to passkeys. (staff)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Offer a passkey after a successful sign in, measure enrolment and failed sign ins, keep passwords while adoption grows, and design recovery first, with support and fraud teams. Decide what removing a password requires. Watch for attackers moving to recovery. Set a target and be honest that some users will keep passwords.

**Follow-ups**
- A shared family computer. What happens?

**Red flags**
- A forced switch on one date.

</details>

## Practise

**Exercise.** Change the origin check to `client.origin.endsWith("example.com")` and add an attempt from `https://badexample.com`.

**Expected result.** The new attempt prints `signed in`, and the other results do not change. Put the exact comparison back and it prints `wrong origin`.
