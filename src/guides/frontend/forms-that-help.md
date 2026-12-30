---
title: "Forms that help: autofill and validation"
description: "Name fields so browsers and password managers can fill them, show errors after the person has tried, and never make them type twice."
order: 20
checked: 2026-12-28
sources:
  - name: "web.dev, Sign-in form best practices"
    url: https://web.dev/articles/sign-in-form-best-practices
  - name: "MDN, :user-invalid"
    url: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Selectors/:user-invalid
  - name: "MDN, Client-side form validation"
    url: https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Forms/Form_validation
  - name: "W3C, Understanding Accessible Authentication (Minimum)"
    url: https://www.w3.org/WAI/WCAG22/Understanding/accessible-authentication-minimum.html
  - name: "W3C, Understanding Redundant Entry"
    url: https://www.w3.org/WAI/WCAG22/Understanding/redundant-entry.html
  - name: "W3C, Understanding Error Identification"
    url: https://www.w3.org/WAI/WCAG22/Understanding/error-identification.html
cases: [button-submits-the-form, aria-live-polite-errors, form-multi-step-wizard]
book: [45-forms-and-validation]
related: [frontend/analytics-you-can-trust, backend/server-validation]
---

## In brief

Most form bugs are the site getting in the way: a password manager that cannot fill, an error before anyone has finished typing, an address asked for twice. Use the platform first, then add what it lacks.

## How it works

### Name fields for machines

Use a real `<form>` with a submit button. Give each field a `type` and an `autocomplete` value: `username` for the email you sign in with, `current-password` on sign in, `new-password` on sign up. Browsers and password managers use these to fill and to offer a strong password.

### Say when it went well

Password managers need to see the sign in succeed. Navigate to another page, or update the history and remove the form.

### Show errors at the right time

`:invalid` matches an empty required field as soon as the page loads. `:user-invalid` waits until the person has used the field or tried to submit. Style that one.

The browser's constraint validation covers required, type, length and pattern. `setCustomValidity` adds your own rule. Whatever you show, say in text which field is wrong and how to fix it. The server must check everything again.

### Two accessibility rules that change designs

- Signing in must not depend on memory alone. Let password managers fill and let people paste. Blocking paste on a sign in field fails WCAG 3.3.8 unless there is another way in that needs no memory or retyping.
- Information already given in the same process is filled in or offered, not asked for again (WCAG 3.3.7). There are exceptions when typing it again is essential, when security needs it, and when the old value is no longer valid.

## Where it breaks in production

- A custom field is a `div`, so nothing can fill it and Enter does not submit.
- Autofill puts in a value and the framework state does not change, so the form says the field is empty.
- Errors appear on the first keystroke.
- A disabled submit button gives no reason.
- The server rejects the form and the page reloads empty.
- The error is red only, with no text and no link to the field.

## Trade-offs

- Native validation messages are free and translated into the browser's language, which may differ from the page's. You cannot style their bubble. Custom messages need `novalidate`, focus handling and announcements that you must maintain.
- Disabling the button after the first press stops double sends. Enable it again when the request fails.
- Fewer fields beat better validation.

## Interview questions

### Why does a password manager not fill your sign in form? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** Often the inputs have no autocomplete values, are not inside a form, or are not real inputs. Add `username` and `current-password`, a form and a submit button.

**Follow-ups**

- What changes on a sign up form?
- How does the manager know it worked?

**Red flags**

- Adding autocomplete="off" to stop the browser.

</details>

### Fields turn red as soon as the page opens. What is wrong? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** The style uses `:invalid`, which matches empty required fields immediately. `:user-invalid` matches after interaction or a submit attempt.

**Follow-ups**

- What would you do for a custom rule?
- When do you clear the error?

**Red flags**

- Removing validation to stop the red.

</details>

### A four step application loses people at step three. What do you look at? (senior)

<details>
<summary>Answer</summary>

**Strong answer.** Where errors happen and how they read, what is asked twice, whether back and refresh keep answers, and whether a phone keyboard matches each field. Measure per field errors without recording values.

**Follow-ups**

- How do you keep answers safely?
- What would you remove first?

**Red flags**

- Guessing from the design and changing colours.

</details>

## Practise

**Exercise.** See when the two selectors match. It needs `npm i playwright` and `npx playwright install chromium`. Save as `forms.cjs` and run `node forms.cjs`.

```js
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent(`<!doctype html><title>t</title>
    <form><label>Email <input id="email" type="email" autocomplete="username" required></label><button>Sign in</button></form>`);
  const show = async (when) => console.log(when.padEnd(26), await page.$eval('#email', (e) => `:invalid=${e.matches(':invalid')} :user-invalid=${e.matches(':user-invalid')}`));
  await show('on load');
  await page.locator('#email').pressSequentially('meera@');
  await show('while typing');
  await page.keyboard.press('Tab');
  await show('after leaving the field');
  await page.reload();
  await page.setContent(`<!doctype html><form><input id="email" type="email" required><button>Sign in</button></form>`);
  await page.click('button');
  await show('after pressing Sign in');
  await browser.close();
})();
```

**Expected result.** On load and while typing `:invalid=true :user-invalid=false`. After leaving the field, and after pressing Sign in on an empty form, both are true. Then open your own sign in page with a password manager and count what you had to type.
