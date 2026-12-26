---
title: Don't log people out on a 5XX
description: A failed token refresh isn't always an expired session. Tell a 401 from an outage, retry start-up reads a little, and keep people signed in through a blip.
date: 2026-12-26T19:00:00+05:30
tags: [error-handling, networking, architecture]
cases: [oauth-pkce-spa-session, error-boundary-recovery, cognitive-load-error-recovery]
---

{% casey "tldr" %}Only a 401 from your refresh call means "signed out". A 5XX, a timeout or a dropped connection means "try again": keep the session, retry the start-up reads twice with a short wait, then show a screen that says the server is unreachable and offers "Try again". Ask your backend for a 503 when its own sign-in provider is down, because a client can't tell an outage from a bad token if both come back as 401. And don't retry a 404.{% endcasey %}

Imagine your sign-in provider fails for 30 seconds. Nothing else is wrong: your API is up and your users' sessions are fine. But access tokens expire every few minutes, and everyone whose token runs out in those 30 seconds asks for a new one and gets an error.

A lot of single-page apps treat that error as "your session has expired". They clear the tokens and show the sign-in screen. The reader, who was in the middle of something, signs straight back in, and the sign-in call goes to the same provider that is still down. Now they're signed out and can't sign in, for a problem that would have fixed itself in 30 seconds if the app had waited.

I built a small app to measure this, a sign-in screen, a token that expires, two start-up reads and a dashboard, with a fake server that can make sign-in fail in four ways. It has a naive client and a fixed one, and a check that drives both through each failure in Chromium. The check's outages last 8 seconds, not 30, to keep it quick.

## The usual mistake

The naive client does what a lot of real ones do. When the access token has expired it asks for a new one, and if that fails for any reason, the reader is signed out:

```js
async function naiveRefresh(s) {
  const r = await fetch('/auth/refresh', { method: 'POST', body: s.refresh }).catch(() => null);
  if (!r?.ok) {
    session.clear();
    throw new SignedOut();
  }
  return session.save(await r.json());
}
```

`!r?.ok` covers a 401, a 503, a 504 and a dropped connection alike. With sign-in answering 503 for 8 seconds, the naive client showed the sign-in screen within 10 ms of the app opening. The check then signed straight back in a second later, the way a person would, and got "Sign-in failed". Once the outage ended the reader had to sign in again, even though their refresh token was valid the whole time.

The same happened with a 2-second blip. Two seconds of trouble at the provider cost every reader whose token expired in that window a sign-in.

## Two kinds of failure

A refresh can fail because the token is no good, or because the call didn't get an answer. Those need opposite responses.

- **401:** the server looked at the refresh token and rejected it. It was revoked, it expired, the reader signed out in another tab. Signing in again is the only way forward.
- **Anything else:** a 5XX, a timeout, a dropped connection, the phone going offline. The token may be perfectly good. The right response is to wait and try again.

The fixed client puts every request through one helper that turns "no answer" into an error of its own, with a 2-second timeout so a request that hangs doesn't hang the app:

```js
async function call(path, options = {}) {
  try {
    return await fetch(path, { ...options, signal: AbortSignal.timeout(2000) });
  } catch {
    throw new Unavailable('network');
  }
}

async function fixedRefresh(s) {
  const r = await call('/auth/refresh', { method: 'POST', body: s.refresh });
  if (r.status === 401) {
    session.clear();
    throw new SignedOut();
  }
  if (!r.ok) throw new Unavailable(r.status);
  return session.save(await r.json());
}
```

Only a 401 clears the session. Everything else throws `Unavailable` and leaves the tokens where they are.

{% casey "gotcha" %}This only works if the backend tells the truth. In the check, I made the server answer 401 while its provider was down, as some backends do when their token check throws. The fixed client signed the reader out exactly like the naive one, within 10 ms of opening. If your refresh endpoint can't reach its own provider, it should answer 503, not 401. That's a one-line change on the server and the client can't make it for you.{% endcasey %}

## Retry the start-up reads, a little

When the app opens, it needs two things before it can draw anything: who the reader is and which workspaces they can see. If either fails with `Unavailable`, the fixed client waits a second and tries again, then two seconds and tries once more:

```js
async function retrying(load) {
  for (const wait of [1000, 2000]) {
    try {
      return await load();
    } catch (error) {
      if (!(error instanceof Unavailable)) throw error;
      await sleep(wait);
    }
  }
  return load();
}
```

Two retries, three seconds in all, is enough to ride out a blip without making a real outage take forever to report. With the 2-second failure, the fixed client showed "Loading…" and then the dashboard at 3.2 s, with no other screen.

Only `Unavailable` is retried. A `SignedOut` goes straight to the sign-in screen, and any other error goes to the error screen without waiting.

## A screen that says what happened

When the retries run out, the fixed client says so, and says the one thing the reader is worried about:

```js
function recovery() {
  screen(
    'recovery',
    el('h1', "We can't reach the server"),
    el('p', "You're still signed in. Try again in a moment."),
    el('button', 'Try again', { onclick: boot }),
  );
}
```

![Two phone screens side by side. On the left, the naive client during the outage: a "Sign in" heading, the message "Sign-in failed. Try again." and a Sign in button. On the right, the fixed client: "We can't reach the server", "You're still signed in. Try again in a moment." and a Try again button.](images/outage-375.png)

With sign-in answering 503 for 8 seconds, the recovery screen appeared at 3.0 s and the session was still in storage when the outage ended. One press of "Try again" brought the dashboard back, with no sign-in.

The dropped connection went the same way: recovery at 3.0 s, session kept. The naive client signed the reader out within 10 ms, and the sign-in a second later failed too.

{% casey "gotcha" %}A request with no answer is the slow case. With nothing coming back, the fixed client's recovery screen took 9 s: three 2-second timeouts plus the 1- and 2-second waits. The naive client, which has no timeout at all, showed "Loading…" for 10.5 s until the gateway gave up with a 504, then signed the reader out anyway. If your users are on phones, pick the timeout for the network they're on, and count retries times timeout before you promise anything.{% endcasey %}

The recovery screen belongs to the calls the app can't work without. A chart that fails to load can show its own error in its own box. The reader's identity and workspace list can't, because without them there is no page to put a box in.

## Don't retry a 404

Retrying is for failures that might go away. A 404 won't. The naive client opens a deep link to an order the way many data libraries do by default: three retries, 1, 2 and 4 seconds apart, whatever the error. [TanStack Query](https://tanstack.com/query/latest/docs/framework/react/guides/query-retries), for one, retries a failed query three times by default, doubling the wait from one second.

For an order that had been deleted, that was 4 requests and 7.2 seconds of "Loading…" before "Something went wrong". The fixed client asks once:

```js
try {
  const o = await api(`/api/orders/${id}`);
  screen('order', el('h1', `Order ${o.id}`));
} catch (error) {
  if (!(error instanceof HttpError && error.status === 404)) throw error;
  history.replaceState(null, '', '#/');
  dashboard(me, workspaces, `Order ${id} no longer exists.`);
}
```

One request, under 200 ms, and the reader lands on the dashboard with a notice that says what happened. The link is replaced in the history, so the back button doesn't take them to the dead order again.

{% casey "tip" %}In TanStack Query, the `retry` option takes a function, `(failureCount, error) => boolean`, so you can retry only what might go away: something like `retry: (count, error) => error.status >= 500 && count < 2`. What `error.status` is called depends on how your fetch function throws.{% endcasey %}

## The other logout bug: "Access denied" for a frame

There's a second way a reader can feel signed out when they aren't. The admin page needs a permission, and the permissions come from their own request, 400 ms after the reader's profile. The naive page starts with an empty permission list and draws straight away:

```js
draw([]);
draw(await api('/api/permissions'));
```

An empty list means no admin permission, so the page showed "Access denied" at about 160 ms and the admin page at about 570 ms. For 400 ms an admin was told they weren't one. On a slow phone that flash lasts long enough to read, and long enough to send someone to their manager asking why their access was removed.

The fix is to tell "not loaded yet" apart from "not allowed":

```js
screen('loading', el('p', 'Loading…'));
draw(await api('/api/permissions'));
```

The fixed page showed "Loading…" and then the admin page at about 570 ms, the same moment, and never said "Access denied". If you keep permissions in a store, give them a third state besides "allowed" and "denied", and have your route guard wait while it's in that state.

## The results

Times are from the moment the app opened.

| Failure | Naive client | Fixed client |
|---|---|---|
| 503 for 8 s | Signed out within 10 ms; signing in again failed | "Can't reach the server" at 3.0 s; still signed in |
| 503 for 2 s | Signed out within 10 ms | Dashboard at 3.2 s, nothing else shown |
| Connection dropped for 8 s | Signed out within 10 ms | "Can't reach the server" at 3.0 s; still signed in |
| No answer for 10 s | Loading until 10.5 s, then signed out | "Can't reach the server" at 9.0 s; still signed in |
| 401 for 8 s, sent during an outage | Signed out | Signed out |
| Refresh token revoked | Signed out | Signed out |
| Deleted order (404) | 4 requests, 7.2 s, an error | 1 request, under 200 ms, a notice |
| Admin page | "Access denied" for 400 ms | Never |

The fixed client still signs people out when it should: a revoked token sends the reader to the sign-in screen within 10 ms. It also signs them out when the backend answers 401 during an outage, because a client has no way to know the backend is wrong.

## How to test it

Download the [whole sample](/writing/session-5xx/sample.zip), then run `npm install`, `npx playwright install chromium` and `npm run check`. It takes about two minutes, prints every case as JSON and fails if the fixed client signs anyone out during a 503, a dropped connection or no answer, retries a 404, or shows "Access denied" to an admin. One case from the run above:

```json
"503 for 2 s": {
  "fixed": { "screens": [[7, "loading"], [3172, "dashboard"]], "sessionKept": true, "signedInAgain": false }
}
```

`npm run serve` starts the server on port 4174. Sign in at `/` (naive) or `/?fixed`, wait a minute for the access token to expire, open `/test/outage?kind=503&seconds=30` in another tab, and reload the app. `kind` can also be `401`, `drop` or `hang`.
