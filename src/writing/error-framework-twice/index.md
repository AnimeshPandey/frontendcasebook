---
title: I built the same error framework twice
description: The boundary was used 141 times. The strategy engine, retry scheduler and API map around it had no callers. What the second version kept, and how small it got.
date: 2026-12-24T10:00:00+05:30
tags: [react, error-handling, architecture]
cases: [error-boundary-recovery, suspense-boundary-granularity, idempotency-retry]
---

{% casey "tldr" %}Put an error boundary around everything people see as a separate thing, and send every failure through one log function. A month later, count who calls the rest. In my first version the boundary was used 141 times, and the four parts around it were never called.{% endcasey %}

Picture a dashboard where one chart gets a row it didn't expect. It throws while rendering, and the whole page goes blank: the header, the filters and every chart that was fine.

React does that on purpose. When a component throws during render, React removes everything up to the nearest error boundary. If there isn't one, that's the whole page.

So I built an error framework. Later, in a different codebase, I built it again. Both are still running, so I went back and counted how often each part gets used.

## Version one had everything

The first one lives in an older Redux-saga codebase. Its core is an error boundary in four sizes: page, tab, step and widget. A page error fills the page. A widget error is a thin bar with a Retry button, and everything around it keeps working. When you switch tabs, the old error clears itself.

That solved the blank page. I kept going, because I thought a framework should also know what to do about an error:

- **A strategy function.** Give it an error and it picks one of four responses, such as retrying or showing fallback data.
- **A retry scheduler.** It waits twice as long after each failure and gives up after three.
- **A map from API calls to components.** If a request failed, the map would say which box on the screen to show it in. I wrote 1,100 lines of it by hand.
- **A trail.** It could keep the last 50 requests and the last 50 actions for each part of the page, so a report could say what happened just before.

With all the styling and messages, it came to 6,467 lines.

## Then I counted the callers

| Part | Used outside the framework |
|---|---|
| Error boundary | 141 places: 79 widgets, 45 pages, 13 tabs, 4 steps |
| Strategy function | 0 |
| Retry scheduler | 0 |
| API-to-component map | 0 |
| Trail | 0 |

The trail was never connected. The boundary has two methods that were meant to read it, and both return an empty array under a note to finish them later. That's easy to miss, because the error on screen looks the same either way.

In a saga app, the request runs far from the component that shows its result. A saga catches the failure and puts a message in the store. Nothing throws during render, so the boundary never hears about it.

To use my strategy function, somebody had to call it from a saga, and that codebase has hundreds of `catch` blocks in its sagas. Each one was a chance to opt in, and opting in changed nothing you could see. The boundary asked for one wrapper around one component, and the blank page went away.

The map had a second problem. It named components and their files as plain strings, so renaming a component left a wrong entry behind and nothing complained.

{% casey "staff" %}Shared code that needs every caller to opt in should pay each caller back straight away. If the benefit only shows up once everyone has joined, plan the rollout before you write the code.{% endcasey %}

## Version two is about a third of the size

The second one lives in a newer codebase built on TanStack Query. It's about 2,300 lines, roughly 1,000 of them a catalog of error messages that teammates added later. It has nearly 70 boundaries so far, most of them around widgets.

The boundary barely changed. Here's the same idea in a small version I wrote for this post:

```jsx
import { Component } from 'react';
import { logError } from './errors.js';

const LOOK = {
  page: { title: 'This page hit a problem', full: true },
  section: { title: 'This section hit a problem', full: true },
  widget: { title: "Couldn't show this", full: false },
};

export function Failed({ size, onRetry }) {
  const { title, full } = LOOK[size];
  return (
    <div role="alert" className={full ? 'failed failed--full' : 'failed'}>
      <p>{title}</p>
      <button type="button" onClick={() => onRetry()}>Try again</button>
    </div>
  );
}

export class Boundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error) {
    logError(error, { size: this.props.size, id: this.props.id });
  }

  componentDidUpdate(oldProps, oldState) {
    if (oldState.error && oldProps.id !== this.props.id) this.setState({ error: null });
  }

  retry = () => {
    this.setState({ error: null });
    this.props.onRetry?.();
  };

  render() {
    if (!this.state.error) return this.props.children;
    return <Failed size={this.props.size} onRetry={this.retry} />;
  }
}
```

The `id` matters: when it changes, the old error clears. Without that, an error on one tab follows you to the next.

`componentDidUpdate` checks the old state, so it only clears an error from before the change. My first draft checked the current state, and when the new content crashed straight away, the crash was logged twice.

The other four parts either moved or went away.

### Sorting moved to where errors are made

Every request goes through one client, and the client throws typed errors. In my small version, that client is a few lines around `fetch`:

```js
import { HttpError, NetworkError } from './errors.js';

export async function request(url, options) {
  let response;
  try {
    response = await fetch(url, options);
  } catch (cause) {
    throw new NetworkError('No response', { cause });
  }
  if (!response.ok) throw new HttpError(response.status, response.statusText);
  return response.json();
}
```

A lost connection gets its own type because browsers word it differently. Chrome says "Failed to fetch" and Safari says "Load failed", so a check on the message is easy to get wrong.

Sorting is then a few `instanceof` checks. It also runs inside the log function, so nobody has to remember to call it:

```js
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export class NetworkError extends Error {}

export function classify(error) {
  if (error instanceof HttpError) return error.status >= 500 ? 'server' : 'request';
  if (error instanceof NetworkError) return 'network';
  return 'bug';
}

const trail = [];
export function leaveCrumb(text) {
  trail.push(text);
  if (trail.length > 20) trail.shift();
}

let send = (event) => console.error(event);
export const setReporter = (fn) => { send = fn; };

export function logError(error, where) {
  send({ kind: classify(error), message: error.message, where, trail: [...trail] });
}
```

That covers the trail too. It's a plain list of 20 entries, kept outside React, and it travels with every logged error.

### Retry moved into the query client

The query client has one retry rule for every query in the app:

```js
import { QueryCache, QueryClient } from '@tanstack/react-query';
import { classify, logError } from './errors.js';

export const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error, query) => logError(error, { query: query.queryKey.join('/') }),
  }),
  defaultOptions: {
    queries: {
      retry: (failures, error) => classify(error) !== 'request' && failures < 1,
      retryDelay: 1000,
    },
  },
});
```

In the sample, a 503 is requested twice and a 404 once. The real rule has grown since. Teammates added the exceptions that matter in production, such as not retrying after a gateway timeout, when the server may still be working on the first request.

### The map went away

The query is called in the component that shows its data, so that component already knows when its request failed, and there's nothing left for a 1,100-line map to do. A failed query doesn't throw during render by default, so the boundary never sees it. The component shows the same box itself:

```jsx
import { useQuery } from '@tanstack/react-query';
import { Failed } from './Boundary.jsx';
import { request } from './client.js';

export function Sales() {
  const sales = useQuery({ queryKey: ['sales'], queryFn: () => request('/api/sales') });

  if (sales.isPending) return <p>Loading…</p>;
  if (sales.isLoadingError) return <Failed size="widget" onRetry={sales.refetch} />;
  return <p>Sales: {sales.data.total}</p>;
}
```

`isLoadingError` is true only when there's nothing to show yet. If a later refresh fails, the old number stays up.

Here's the sample with two widgets. The first one crashes, then its request fails, then somebody presses the button:

```text
a widget crashes:  Couldn't show this [Try again] Visits: 99
its request fails: Couldn't show this [Try again] Visits: 99
after Try again:   Sales: 42, Visits: 99
```

{% casey "gotcha" %}You can send failed requests to the boundary with `throwOnError: true`. On its own, "Try again" then shows the same error without sending a new request. Wrap the boundary in `QueryErrorResetBoundary` and pass its `reset` as `onRetry`. Each failure is also logged twice, once by the query client and once by the boundary.{% endcasey %}

## What I'd still change

The trail is the least used part again. In the second version, one place records page changes. The only action recorded is signing out, and signing out then clears the list. Next time I'd record page changes only, and add clicks when a real bug needed them.

I also started both versions by working out how to classify an error. Now I'd start with where a person sees it. Once the error is in the right box with a way to retry, sorting it mostly helps the logs.

## Before you build one

1. Put a boundary around each thing people see as separate, starting with widgets.
2. Give it an id that changes when the content changes, so old errors clear.
3. Throw typed errors from one client, and sort them inside one log function.
4. Let the data layer own retry.
5. Build what people see before you build the diagnostics.
6. After a month, count the callers of each part and delete the ones with none.

{% casey "tip" %}Number 6 takes a minute. Search for each exported name, leave out the framework's own folder and its tests, and look for zeros.{% endcasey %}
