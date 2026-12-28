---
title: "HTTP caching and conditional requests"
description: "What a CDN may store, when it must ask again, and how an ETag stops one edit from erasing another."
order: 29
checked: 2026-12-28
sources:
  - name: "Cloudflare: Cache-Control and Vary"
    url: https://developers.cloudflare.com/cache/concepts/cache-control/
  - name: "RFC 9111: HTTP caching"
    url: https://www.rfc-editor.org/rfc/rfc9111.html
  - name: "RFC 9110: HTTP semantics, conditional requests"
    url: https://www.rfc-editor.org/rfc/rfc9110.html
  - name: "RFC 5861: stale-while-revalidate and stale-if-error"
    url: https://www.rfc-editor.org/rfc/rfc5861.html
  - name: "RFC 6585: 428 Precondition Required"
    url: https://www.rfc-editor.org/rfc/rfc6585.html
related:
  - backend/caching-and-stampedes
  - backend/api-design
  - backend/idempotency-keys
---

## In brief

As a frontend developer you read `Cache-Control` in the network panel. As a backend developer you write it, and a wrong value can show one customer another customer's page. A private cache belongs to one user, such as the browser. A shared cache serves many, such as a CDN. Your headers tell each what it may keep and for how long.

The same headers that save work on reads can protect writes. An `ETag` names a version, and `If-Match` says "change it only if it is still that version".

## How it works

A stored response is **fresh** while its age is under its lifetime. `max-age` sets the lifetime for every cache, and `s-maxage` overrides it for shared caches. After that it is **stale**, and the cache usually asks the origin whether it changed.

| Directive | What it tells a shared cache |
|---|---|
| `no-store` | Do not keep it at all |
| `private` | Do not keep it. A browser may |
| `no-cache` | Keep it, but check with the origin before each use |
| `s-maxage=60` | Fresh for 60 seconds, and do not serve it stale |
| `stale-while-revalidate=30` | For 30 seconds after it goes stale, serve it and refresh behind the reader |

A request with an `Authorization` header is special. A shared cache must not reuse its response unless the response says it may, for example with `public` or `s-maxage`. Cookies get no such rule: a response with `Set-Cookie` can be stored.

Save this as `shared-cache.mjs`.

```js
const directives = (header) =>
  new Map(header.toLowerCase().split(",").map((part) => part.trim().split("=")).filter(([name]) => name));

// What may a CDN do with a response it was offered, `age` seconds later?
export function decide({ cacheControl = "", age = 0, authorized = false }) {
  const d = directives(cacheControl);
  if (d.has("no-store") || d.has("private")) return "do not store";
  if (authorized && !["public", "s-maxage", "must-revalidate"].some((name) => d.has(name))) return "do not reuse";
  if (d.has("no-cache")) return "ask the origin";
  const lifetime = d.get("s-maxage") ?? d.get("max-age");
  if (lifetime === undefined) return "ask the origin";
  if (age < Number(lifetime)) return "serve";
  const strict = ["s-maxage", "must-revalidate", "proxy-revalidate"].some((name) => d.has(name));
  if (!strict && age < Number(lifetime) + Number(d.get("stale-while-revalidate") ?? 0)) return "serve and refresh";
  return "ask the origin";
}

export function createResource(body) {
  let version = 1;
  const etag = () => `"v${version}"`;
  return {
    read: (ifNoneMatch) => (ifNoneMatch === etag() ? { status: 304, etag: etag() } : { status: 200, etag: etag(), body }),
    write(ifMatch, next) {
      if (ifMatch === undefined) return { status: 428 };
      if (ifMatch !== etag()) return { status: 412 };
      body = next;
      version += 1;
      return { status: 200, etag: etag() };
    },
  };
}

const show = (label, input) => console.log(label.padEnd(36), decide(input));
show("max-age=60, 30 s old", { cacheControl: "max-age=60", age: 30 });
show("max-age=60, swr=30, 70 s old", { cacheControl: "max-age=60, stale-while-revalidate=30", age: 70 });
show("s-maxage=60, swr=30, 70 s old", { cacheControl: "s-maxage=60, stale-while-revalidate=30", age: 70 });
show("private, max-age=60", { cacheControl: "private, max-age=60" });
show("max-age=60, with Authorization", { cacheControl: "max-age=60", authorized: true });
show("public, max-age=60, Authorization", { cacheControl: "public, max-age=60", authorized: true });
show("nothing said", {});

const price = createResource("100");
const ana = price.read().etag;
const ben = price.read().etag;
console.log("Ana saves", price.write(ana, "110").status);
console.log("Ben saves", price.write(ben, "95").status);
console.log("price is", price.read().body);
console.log("unchanged read", price.read(price.read().etag).status);
```

It prints:

```text
max-age=60, 30 s old                 serve
max-age=60, swr=30, 70 s old         serve and refresh
s-maxage=60, swr=30, 70 s old        ask the origin
private, max-age=60                  do not store
max-age=60, with Authorization       do not reuse
public, max-age=60, Authorization    serve
nothing said                         ask the origin
Ana saves 200
Ben saves 412
price is 110
unchanged read 304
```

The third line surprises people. RFC 9111 says an applicable `s-maxage` forbids serving stale, so the `stale-while-revalidate` beside it has nothing to do in a cache that follows the RFC. CDNs document their own behaviour, so test yours.

The model is smaller than a real cache. It leaves out `Expires`, the guessing of a lifetime when none is given, request directives and `Vary`.

## Where it breaks in production

- **A personal page is cached for everyone.** A session cookie identifies the user, the response says `max-age=300`, and a CDN rule caches the path. Send `private` or `no-store` on anything about one person.
- **The cache key is too small.** The response depends on a header such as `Accept-Language`, but `Vary` does not name it, so one reader's version goes to the next. Some CDNs ignore most `Vary` values until you configure them, so test with two different header values.
- **The cache key is too large.** `Vary: User-Agent` or `Vary: Cookie` makes nearly every request different, and the hit rate drops to almost nothing.
- **A write leaves old copies.** A cache drops its copy of a URL when a `PUT`, `POST` or `DELETE` to that URL succeeds through it. Other caches, and other URLs such as the list page, keep theirs until they expire or you purge them.
- **Silent overwrite.** Two people edit the same record and the second save wins. With `If-Match`, the second gets `412` and can look at what changed.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Long lifetime with a new URL on each change | Almost no requests reach you | Only works for files whose name you control |
| Short `s-maxage` | The origin sees little traffic, and data is never very old | Every expiry sends one request back, or many at once |
| `stale-while-revalidate` | Readers do not wait for the refresh | Someone sees old data on purpose |
| Purge on write | Fresh as soon as the purge lands | A purge can fail or be forgotten, so keep a lifetime as a backstop |
| `If-Match` on writes | No lost updates | Every client must read the version first and handle `412` |

## Interview questions

### What is the difference between no-cache and no-store? (junior)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** `no-store` says not to keep the response at all. `no-cache` lets a cache keep it, but it must check with the origin before using it again, and a `304` avoids sending the body twice.

**Follow-ups**
- Which would you use on a bank statement?

**Red flags**
- Saying that `no-cache` means nothing is cached.

</details>

### Users report seeing another user's name at the top of the page. Where do you look? (mid)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** At what sits between the user and the application. I read the response headers of that page and the CDN rules for the path. A shared cache stored a personal response. I purge it, send `private` or `no-store`, and check for a rule that overrides the headers.

**Follow-ups**
- Why did it not happen in development?
- How would you stop the next page from doing it?

**Red flags**
- Looking only at the browser cache.

</details>

### Two admins edit one record and a change is lost. How do you fix it over HTTP? (senior)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The read returns an `ETag` for the version. The write sends it in `If-Match`, and the server applies the change only if it still matches, in the same statement or transaction as the check. Otherwise it answers `412`. I can require the header and answer `428` without it.

**Follow-ups**
- What does the screen do with the `412`?
- Why must the check and the write be one step?

**Red flags**
- Comparing timestamps to the second.
- Checking the version and then writing in a second, unguarded query.

</details>

### You must cache an API that many customers call with tokens. How? (staff)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** First split what is the same for everyone from what is not. Shared data gets its own URL and `s-maxage`. Personal data stays `private`. If answers differ by customer and are worth caching, the customer must be part of the cache key, checked at the edge after the token is verified, and I would test that one customer cannot reach another's copy. A cache hit never reaches my server, so if only signed in customers may see even the shared data, the edge must check the token on every request.

**Follow-ups**
- What is in the key?
- How do you remove one customer's copies?

**Red flags**
- Adding `public` to make the hit rate go up.
- A cache key built from a header the client chooses and nobody verifies.

</details>

## Practise

**Exercise.** Add `stale-if-error` to `decide`: take a new input `originFailed`, and serve a stale copy during that window.

**Expected result.** With `max-age=60, stale-if-error=300`, age 100 and a failed origin, the answer is `serve`. With age 400 it is `ask the origin`. With `private` it is still `do not store`, and with `no-cache`, `s-maxage`, `must-revalidate` or `proxy-revalidate` no stale copy is served.
