---
title: A Zod failure is five different failures
description: A form, a link, saved data, an API response and env config can all fail the same parse call. Each one needs a different response.
date: 2026-12-26T23:45:00+05:30
tags: [error-handling, typescript, architecture]
cases: [error-boundary-recovery, env-vars-build-time, contract-tests-msw]
---

{% casey "tldr" %}Data reaches a frontend through at least five doors: a form, the address bar, saved storage, an API response and the app's own config. Calling `.parse()` at every door and sending every failure to one error screen treats a typo, an old link, a stale preference, a backend change and a broken deploy as the same thing. In my sample that blanked the whole page for three of them and dumped 404 characters of JSON under a form. Decide per door who made the mistake and who needs to hear about it.{% endcasey %}

Zod makes it easy to check data where it enters your app. The same ease makes it tempting to check it the same way everywhere: call `.parse()`, let it throw, and let one error boundary catch whatever comes out. That treats every failure as "the data is wrong, stop".

But the reason the data is wrong depends on where it came from. A person who typed a bad email made a mistake and can fix it. A link from last year was right when it was made. A preference saved by an older version of your app is your own old format. A new value in an API response means the backend changed. A missing environment variable means the deploy is broken. Those have different owners, and they need different responses.

| Door | Whose mistake | Who hears | What to do |
|---|---|---|---|
| A form | The person typing | The person, next to the field | Show every field's message and keep what they typed |
| The address bar | An old or edited link | Nobody | Fall back field by field |
| Saved storage | An older version of your app | Nobody | Migrate what you can, reset the rest, save the result |
| An API response | The backend, or your types | Your team | Show what you can, report the rest |
| Env config | The deploy | Whoever deployed | Stop at startup with a list a person can read |

I built a small orders page that reads all five through Zod 4.6.7, twice: a naive client that calls `.parse()` everywhere and shows "Something went wrong." when anything throws, and a fixed client that handles each door its own way. Then I broke each door.

![Two phone screens of an orders page loaded with a changed API response, an old link and old saved preferences. The naive client shows only "Something went wrong. Try reloading the page." The fixed client shows five orders, a note that one couldn't be shown, and the profile form.](images/three-failures-at-once-375.png)

## A form: the person needs to see it

The naive form catches the error and shows `error.message`. In Zod 4 that message is the list of issues as JSON, so after typing a blank name and `ann@`, the page showed 404 characters starting `[ { "origin": "string", "code": "too_small"`. The two messages I wrote for people were in there, one of them after Zod's email regex.

The fixed form uses `safeParse` and turns the issues into one message per field:

```js
const result = Profile.safeParse(data);
if (!result.success) {
  const { fieldErrors } = z.flattenError(result.error);
  for (const [name, messages] of Object.entries(fieldErrors)) {
    document.getElementById(`${name}-error`).textContent = messages[0];
    document.getElementById(name).setAttribute('aria-invalid', 'true');
  }
  document.getElementById(Object.keys(fieldErrors)[0]).focus();
}
```

Both messages appeared under their fields, focus moved to Name, and the email field kept `ann@` so it could be fixed rather than retyped. Each message element is tied to its input with `aria-describedby`, so a screen reader reads it with the field.

![The profile form after submitting a blank name and "ann@". The naive client shows a paragraph of JSON under the Save button. The fixed client shows "Enter your name." under Name and "Enter an email address like ann@example.com." under Email.](images/profile-form-375.png)

## The address bar: nobody needs to see it

A link like `?status=paused`, for a status that doesn't exist, blanked the naive page. The person who clicked it did nothing wrong, and there's nothing they can do on an error screen except remove the query by hand, which most people won't think of.

The fixed client gives each field its own fallback with `.catch()`, then rewrites the address to match what's on screen:

```js
const Filters = z.object({ status: z.enum(['all', 'paid', 'pending', 'refunded']).catch('all') });
```

It showed all six orders with the filter on All, and the address became `/fixed`. I wrote a [whole post on reading state from the address](/writing/url-state/); the short version is that a bad field should cost you that field and nothing else.

## Saved storage: your own old format

This one is the most painful, because it doesn't go away. I saved preferences in the shape an "older version" of the app used, `{"theme":"blue","columns":"customer,total"}`, where `columns` was a comma-separated string. The naive client crashed on all 3 of 3 loads and never touched the stored value. Reloading doesn't help; the only way out is clearing the site's storage by hand.

The fixed client treats storage as data it wrote itself and can repair:

```js
const Prefs = z.object({
  theme: z.enum(['light', 'dark']).catch('light'),
  columns: z
    .preprocess((v) => (typeof v === 'string' ? v.split(',') : v), z.array(z.enum(COLUMNS)))
    .catch(COLUMNS),
});

let stored;
try {
  stored = JSON.parse(localStorage.getItem('prefs') ?? '{}');
} catch {
  stored = {};
}
const prefs = Prefs.parse(stored ?? {});
localStorage.setItem('prefs', JSON.stringify(prefs));
```

`preprocess` turns the old string into the new array, so the person keeps their choice of columns. The theme `blue` no longer exists, so it falls back to light. Writing the result back means the old shape is gone after the first load. The `JSON.parse` gets its own `try`: a half-written value throws a `SyntaxError` before Zod ever sees it.

{% casey "gotcha" %}`.catch()` hides the failure completely, which is right for a link or your own stored data and wrong for an API response. If a fallback would hide a change somebody needs to know about, report it from inside the catch, or don't use catch there.{% endcasey %}

## An API response: your team needs to see it

I changed the API response the way backends usually change: every order gained a `currency` field, one order got a new status, `on_hold`, and one total arrived as the string `"95.00"`. The naive client threw on the first problem and showed the error screen. Nothing reached the team; the only trace was "ZodError" in the console of one person's browser.

The fixed client checks the outer shape first, then each order on its own:

```js
const rows = z.object({ orders: z.array(z.unknown()) }).safeParse(json);
if (!rows.success) {
  report(['orders'], z.prettifyError(rows.error));
  return { orders: [], skipped: null };
}
rows.data.orders.forEach((row, i) => {
  const RowSchema = Order.extend({
    status: z.enum(STATUSES).catch((ctx) => {
      report(['orders', i, 'status'], `Unknown status ${JSON.stringify(ctx.input)}`);
      return 'unknown';
    }),
  });
  const result = RowSchema.safeParse(row);
  if (result.success) orders.push(result.data);
  else for (const issue of result.error.issues) report(['orders', i, ...issue.path], issue.message);
});
```

It showed 5 of the 6 orders, one of them with status "Unknown", and a note: "1 order couldn't be shown. We've told the team." Two reports reached the server, each with the exact path: `orders.3.status` and `orders.5.total`. The rest of the page, the filter and the form kept working.

Two choices in there are judgment calls. An unknown status still shows the order, because hiding an order from an orders list is worse than not knowing its status. A total that isn't a number skips the row, because showing the wrong amount is worse than showing no amount. The new `currency` field caused no trouble in either client: `z.object` drops keys it doesn't know about by default.

{% casey "staff" %}The path is what makes a report useful. `orders.5.total: expected number, received string` tells you which field changed and where to look; "Something went wrong" on one person's screen tells you nothing.{% endcasey %}

## Env config: stop, and say why

This is the one place the naive approach is right to throw. If `PAGE_SIZE` is `twenty` and `SUPPORT_EMAIL` is `help@`, the app shouldn't start. Both clients exited with code 1 before serving a single request.

The difference is who has to read the result. The naive server printed 32 lines: the source line, the issues as JSON including Zod's full email regex, and a stack trace. The first variable name was on line 11. The fixed server prints 5 lines, with the first variable name on line 3:

```text
The app can't start. Fix these environment variables:
✖ Invalid input: expected number, received NaN
  → at PAGE_SIZE
✖ Invalid email address
  → at SUPPORT_EMAIL
```

```js
const result = Env.safeParse(process.env);
if (!result.success) {
  console.error(`The app can't start. Fix these environment variables:\n${z.prettifyError(result.error)}`);
  process.exit(1);
}
```

In a frontend build, run the same check when the build starts, so a bad config fails the deploy instead of shipping a page that breaks for everyone.

## The results

| Door | Naive client | Fixed client |
|---|---|---|
| API response changed | Error screen, nothing reported | 5 of 6 orders, a note, 2 reports with paths |
| Link to a status that doesn't exist | Error screen | All orders, address rewritten |
| Preferences saved by an older version | Error screen on 3 of 3 loads | Columns migrated, storage rewritten |
| Form with a blank name and a bad email | 404 characters of JSON | A message under each field, focus on the first |
| Env config with two bad values | Exits, 32 lines, first name on line 11 | Exits, 5 lines, first name on line 3 |

## How to test it

Download the [whole sample](/writing/zod-boundaries/sample.zip), then run `npm install`, `npx playwright install chromium` and `npm run check`. It takes about 10 seconds, breaks each door on both clients and prints every result as JSON. `npm run serve` starts the page on port 4178: `/` is the naive client and `/fixed` the fixed one. Try `?status=paused`, or open the console and set `localStorage.prefs` to an old shape, then reload both.
