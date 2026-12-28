---
title: "HTML email, for people who build web pages"
description: "Why a layout that works in every browser breaks in a mail client, what to write instead, and how to catch it before sending."
order: 35
checked: 2026-12-28
sources:
  - name: "Google, CSS support in Gmail"
    url: https://developers.google.com/workspace/gmail/design/css
  - name: "Microsoft, Word HTML rendering in Outlook 2007"
    url: https://learn.microsoft.com/en-us/previous-versions/office/developer/office-2007/aa338201(v=office.12)
  - name: "Can I email, display flex"
    url: https://www.caniemail.com/features/css-display-flex/
  - name: "MDN, presentation role"
    url: https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/presentation_role
cases: []
book: []
related: [frontend/forms-that-help, frontend/right-to-left-and-long-text]
---

## In brief

Receipts, invitations and password resets are front end work that runs in software you cannot update. Mail clients support different subsets of HTML and CSS, so write for the weakest one your readers use, and test there.

## How it works

### Two facts that surprise people

Outlook 2007 began rendering HTML mail with the engine of Microsoft Word. Can I email records no flexbox and no grid in the Windows versions of Outlook it tested with that engine.

Gmail supports `<style>` in the head and inline `style` attributes, within a list of supported properties. In the Gmail mobile app, for accounts from another provider such as IMAP or Exchange, Google says style blocks and media queries are removed and only inline styles apply.

### What to write

Tables for layout, styles inline, one column that reads well at any width, real text rather than text inside images, and `alt` on every image. Mark layout tables so a screen reader does not announce rows and columns.

```html
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
  <tr>
    <td style="padding: 16px; font-family: Arial, sans-serif; font-size: 16px;">
      <p style="margin: 0 0 12px;">Your order has shipped.</p>
      <a href="https://example.com/orders/81" style="color: #0b57d0;">Track order 81</a>
    </td>
  </tr>
</table>
```

### Catch risky layout before sending

Templates drift. A small check in CI reports properties that will not survive. Save this as `check-email.mjs`.

```js
// Flag layout that classic Outlook on Windows does not support, before an email is sent.
const RISKY = [
  [/display\s*:\s*(inline-)?flex/i, 'flexbox'],
  [/display\s*:\s*(inline-)?grid/i, 'grid'],
  [/border-radius\s*:/i, 'rounded corners (square in Outlook)'],
];

export function problems(html) {
  return RISKY.filter(([pattern]) => pattern.test(html)).map(([, name]) => name);
}
```

```js
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { problems } from './check-email.mjs';

test('a flex layout is reported and a table layout is not', () => {
  assert.deepEqual(problems('<div style="display:flex">Hi</div>'), ['flexbox']);
  assert.deepEqual(problems('<table role="presentation"><tr><td>Hi</td></tr></table>'), []);
});
```

`node --test check-email.test.mjs` passes. It reads text, so it cannot see what a client does. It only stops the obvious mistakes.

## Where it breaks in production

### The button is an image

Images are often blocked until the reader allows them. A button that is only a picture is then an empty box. Use a styled link.

### A link that does something

Security tools and previews may open links before the reader does. A link that confirms or unsubscribes on a plain GET can act by itself. Land on a page and ask for a click.

### User data in the template

A name or comment placed in HTML mail needs escaping, exactly as on a web page.

## Trade-offs

An email framework hides the table markup and adds a build step and its own limits. Writing by hand is small and fragile. Either way the test is the same: send it to the clients your readers use. A plain text part costs little and is what some readers see.

## Interview questions

### Why not use flexbox in an email? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Some mail clients do not support it, including Windows Outlook versions that render with Word. Tables and inline styles are dull and work widely.

**Follow-ups**

- How would you check which clients your readers use?
- What happens to your media queries in Gmail with a non Google account?

**Red flags**

- "Every client is a browser."
- Testing only in the web client you use.

</details>

### How do you make an email accessible? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Real text in a sensible order, a language on the root element, alt text, links that say where they go, enough contrast, and layout tables marked as presentation.

**Follow-ups**

- What should the alt text of a logo be?
- How does your email look in forced dark mode?

**Red flags**

- One large image with all the words.
- "Click here" as the only link text.

</details>

### Design the system that sends a password reset mail. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A template with escaped values and a text part, a single use token with a short life, a link to a page that asks for the new password, a queue with retries and a key for each message so that a repeat send is unlikely, and no statement about whether the address has an account.

**Follow-ups**

- A scanner opens the link first. What happens?
- How do you know the mail arrived?

**Red flags**

- Putting the new password in the mail.
- A reset link that works forever.

</details>

## Practise

**Exercise.** Add a rule to `problems` that reports `position:` declarations, and a test that a `background-position` style is not reported.

**Expected result.** `position: absolute` is reported, `background-position: center` is not, and the first test still passes.
