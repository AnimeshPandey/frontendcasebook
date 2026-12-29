---
title: "Design a one time code input: paste, autofill and the keyboard"
description: "One text field with the right attributes beats six boxes. The hard parts are pasted codes, filling from a message, and saying what went wrong."
order: 71
checked: 2026-12-29
sources:
  - name: "MDN, the autocomplete attribute"
    url: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/autocomplete
  - name: "MDN, WebOTP API"
    url: https://developer.mozilla.org/en-US/docs/Web/API/WebOTP_API
  - name: "MDN, the inputmode attribute"
    url: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/inputmode
  - name: "MDN, input type number"
    url: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/number
  - name: "WCAG 2.2: on input"
    url: https://www.w3.org/WAI/WCAG22/Understanding/on-input.html
cases: [autocomplete-attributes]
book: []
related: [frontend/forms-that-help, frontend/focus-and-keyboard]
---

## In brief

A code sent by message or shown in an app is a few digits that a person copies, or that the phone offers to fill in. Treat it as one string in one field. Six separate boxes match the design and break the two things people do most: paste and autofill.

## How it works

### One field, four attributes

```html
<label for="code">6 digit code</label>
<input id="code" name="code" autocomplete="one-time-code" inputmode="numeric" spellcheck="false">
```

`autocomplete="one-time-code"` says what the field is for, so the browser can offer a code it has received. `inputmode="numeric"` asks for a digit keyboard. The type stays `text`: a code is made of digits but is not a number, and MDN advises against `type="number"` for such values.

### Filling from a message

Safari offers to fill a code from a text message into a field marked this way. In browsers with the WebOTP API, a page can ask for the code with `navigator.credentials.get()` and receive it once the person agrees, if the last line of the message names your domain and the code, as in `@www.example.com #123456`. Treat both as a help. The field must still work by typing.

### Paste

Accept anything and clean it: drop what is not a digit, then keep six. Do it on the `input` event, which fires for typing, paste, drop and autofill, not only on `paste`. It does not fire when your own script sets the value, as after WebOTP, so call the same function there. Do not add `maxlength="6"`. A pasted `123 456` is cut to `123 45` before your code sees it.

### Errors

Say which problem it is: wrong, expired or too many tries, and what to do next. Keep what was typed and select it, so the next paste replaces it. Point `aria-describedby` at a region that holds the message and has `role="alert"`.

### Sending on its own

Submitting on the sixth digit saves a tap and takes away the chance to fix a typo. If you do it, say so in text before the field (WCAG 3.2.2 asks that people are told), send each distinct value once and keep the button.

## Where it breaks in production

- A pasted code with a space loses its last digit, because of `maxlength`.
- Six boxes of one character each take one digit from a paste.
- A number field shows step arrows, and code that turns the value into a number loses a leading zero.
- Sending runs on both `input` and `change` and uses up two tries.
- The field is emptied after an error and the person has to open the message again.

## Trade-offs

- One field is sturdy. Six boxes look like the comp and need script for focus, paste, delete and autofill.
- Sending on the last digit is quick. A button leaves time to check.
- Codes by text message are familiar, and a person can be tricked into reading one to an attacker. A passkey is bound to your site.

## Interview questions

### Which attributes does a code field need, and why not type number? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** A labelled text input with `autocomplete="one-time-code"` and `inputmode="numeric"`. A code is a string of digits: a leading zero matters, and stepping it up or down means nothing.

**Follow-ups**

- What does `inputmode` change on a desktop?
- Where does the label go?

**Red flags**

- Uses `type="number"`.
- Has a placeholder and no label.

</details>

### People say the code is always rejected when they paste it. Where do you look? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** At what reaches the server. `maxlength` cuts a pasted value that contains spaces or dashes, and the last digit is lost. Remove it, strip everything but digits on `input`, and trim on the server too.

**Follow-ups**

- How would a test reproduce a real paste?
- What if the message puts the code after other digits?

**Red flags**

- Blames the person for copying a space.
- Blocks pasting.

</details>

### Design the code step of sign in, including abuse. (senior)

<details>
<summary>Answer</summary>

**Strong answer.** One field as above, a clear error for each cause, a resend with a visible wait, and no hint about whether the account exists. On the server the code expires, works once, and tries are limited per account and per address. Offer a passkey as the way that cannot be read out to a stranger.

**Follow-ups**

- What do you do after the third wrong try?
- How does the screen reader learn that a new code was sent?

**Red flags**

- Checks the number of tries only in the browser.
- Keeps a code valid after it is used.

</details>

## Practise

**Exercise.** Predict what each of the three targets holds after `123 456` is pasted into it. It needs `npm i playwright` and `npx playwright install chromium firefox`. Save as `code.cjs` and run `node code.cjs`. It may replace what is on your clipboard.

```js
const { chromium, firefox } = require('playwright');

const clean = `<script>
  const field = document.getElementById('cleaned');
  field.addEventListener('input', () => { field.value = field.value.replace(/\\D/g, '').slice(0, 6); });
</script>`;
const html = `<input id="source" value="123 456">
<input id="capped" maxlength="6" inputmode="numeric">
<input id="cleaned" inputmode="numeric" autocomplete="one-time-code">
<div>${'<input class="box" maxlength="1" size="1">'.repeat(6)}</div>${clean}`;
const mod = process.platform === 'darwin' ? 'Meta' : 'Control';

(async () => {
  for (const type of [chromium, firefox]) {
    const browser = await type.launch();
    const page = await browser.newPage();
    await page.setContent(html);
    await page.focus('#source');
    await page.keyboard.press(`${mod}+A`);
    await page.keyboard.press(`${mod}+C`);
    for (const target of ['#capped', '#cleaned', '.box']) {
      await page.focus(target);
      await page.keyboard.press(`${mod}+V`);
    }
    const result = await page.evaluate(() => [
      document.getElementById('capped').value,
      document.getElementById('cleaned').value,
      [...document.querySelectorAll('.box')].map((box) => box.value),
    ]);
    console.log(type.name(), JSON.stringify(result));
    await browser.close();
  }
})();
```

**Expected result.** `capped` holds `123 45`, `cleaned` holds `123456`, and of the six boxes only the first has a character, `1`. Chromium 159 and Firefox 159 agree.
