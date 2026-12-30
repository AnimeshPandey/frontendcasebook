---
title: "Code review round: a tip form that takes money"
description: "Review a React tip form across three files. It can charge twice, loses a cent, reads a comma as the end of the number and hides failures."
order: 86
checked: 2026-12-30
sources:
  - name: "Stripe, Idempotent requests"
    url: https://docs.stripe.com/api/idempotent_requests
  - name: "MDN, parseFloat"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/parseFloat
  - name: "MDN, JSON.stringify"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/JSON/stringify
  - name: "GOV.UK Design System, Text input"
    url: https://design-system.service.gov.uk/components/text-input/
cases: [button-submits-the-form, amount-changes-when-scrolling]
book: [45-forms-and-validation, 173-money-in-the-browser]
related: [frontend/code-review-round]
---

## In brief

A form that sends money deserves a slower review than its size suggests. Here the faults are in how often it sends, what number it sends and what the person is told.

## How it works

The description says: "Adds tipping. The reader types an amount in dollars and presses Send."

`api.js`

```js
export async function sendTip(creator, cents) {
  const response = await fetch('/api/tips', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ creator, cents }),
  });
  if (!response.ok) throw new Error(`Tip failed: ${response.status}`);
}
```

`money.js`

```js
export function toCents(text) {
  return Math.floor(parseFloat(text) * 100);
}
```

`TipForm.jsx`

```jsx
import { useState } from 'react';
import { sendTip } from './api.js';
import { toCents } from './money.js';

export function TipForm({ creator }) {
  const [amount, setAmount] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    try {
      await sendTip(creator, toCents(amount));
      setAmount('');
    } catch (error) {
      console.error(error);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <label htmlFor="amount">Tip in dollars</label>
      <input id="amount" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} />
      <button>Send tip</button>
    </form>
  );
}
```

Write your comments before you open the findings. For each one, say what goes wrong, how you would show it and what you would change. There is also one line here that reviewers often flag and should not.

## Where it breaks in production

<details>
<summary>The findings, worst first</summary>

Each fault below was reproduced on 30 December 2026 with React 19.3.1 in Chromium and Firefox, against made up answers from the server, and the fixed files were run the same way.

1. **A double press sends two tips.** Nothing stops a second submit while the first is on its way: two presses made two requests. Ignore submits while sending. Also send an [idempotency key](https://docs.stripe.com/api/idempotent_requests) that stays the same for as long as the same tip is unconfirmed, so a lost answer cannot turn into a second charge. The server has to store the key for this to work, so the comment is for both sides.

2. **4.35 is sent as 434 cents.** `parseFloat("4.35") * 100` is `434.99999999999994`, and `Math.floor` drops it to 434. Read dollars and cents from the text as two whole numbers instead.

3. **A comma cuts the number short.** `4,35` is sent as 400 cents, because [`parseFloat`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/parseFloat) stops at the first character it cannot read. Many people write decimals with a comma. An empty field is worse: `NaN` [becomes `null`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/JSON/stringify) in the request. Accept a strict format and say what is wrong with anything else.

4. **A failure looks like nothing happened.** The error goes to the console. The form looks as it did before, so the person presses again, which leads back to the first finding. Show a message in an element with `role="alert"`, keep what they typed, and say whether trying again is safe. A refusal and a lost answer need different words. Confirm success as well: an emptied field is not a receipt.

**Leave this alone.** The field is a text input with `inputMode="decimal"`, not `type="number"`. That is deliberate, and the [GOV.UK guidance](https://design-system.service.gov.uk/components/text-input/) recommends it: a number input can change its value when the page is scrolled over it.

**The change, fixed**

`api.js`

```js
export async function sendTip(creator, cents, key) {
  const response = await fetch('/api/tips', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key },
    body: JSON.stringify({ creator, cents }),
    signal: AbortSignal.timeout(15000),
  });
  if (response.status >= 400 && response.status < 500) return 'refused';
  if (!response.ok) throw new Error(`Tip not confirmed: ${response.status}`);
  return 'sent';
}
```

`money.js`

```js
// Digits, then at most two decimals. Anything else is refused, not guessed.
export function toCents(text) {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(text.trim());
  if (!match) return null;
  const cents = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  return cents > 0 && Number.isSafeInteger(cents) ? cents : null;
}
```

`TipForm.jsx`

```jsx
import { useRef, useState } from 'react';
import { sendTip } from './api.js';
import { toCents } from './money.js';

export function TipForm({ creator }) {
  const [amount, setAmount] = useState('');
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState('');
  const [done, setDone] = useState('');
  const busy = useRef(false); // known at once, before the next render
  const unconfirmed = useRef(null); // the tip that may or may not have arrived, and its key

  async function handleSubmit(event) {
    event.preventDefault();
    if (busy.current) return;
    const cents = toCents(amount);
    if (cents === null) {
      setProblem('Type an amount above zero, such as 4.35, with a dot.');
      return;
    }
    const tip = `${creator} ${cents}`;
    if (unconfirmed.current?.tip !== tip) unconfirmed.current = { tip, key: crypto.randomUUID() };
    busy.current = true;
    setSending(true);
    setProblem('');
    setDone('');
    try {
      const result = await sendTip(creator, cents, unconfirmed.current.key);
      unconfirmed.current = null;
      if (result === 'refused') {
        setProblem('Your tip was not accepted. Nothing was taken.');
      } else {
        setDone(`Sent ${amount.trim()} dollars.`);
        setAmount('');
      }
    } catch {
      setProblem('We do not know yet if your tip arrived. Pressing Send again will not send it twice.');
    } finally {
      busy.current = false;
      setSending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <label htmlFor="amount">Tip in dollars</label>
      <input
        id="amount"
        inputMode="decimal"
        readOnly={sending}
        value={amount}
        onChange={(event) => setAmount(event.target.value)}
      />
      <button aria-disabled={sending}>{sending ? 'Sending' : 'Send tip'}</button>
      <p role="alert">{problem}</p>
      <p role="status">{done}</p>
    </form>
  );
}
```

</details>

## Trade-offs

Refusing `4,35` is the safe choice for a small form, and it is not the kind one. A product used in several countries should parse with the reader's locale and show the amount back before charging. Raise it, and agree whether it belongs in this change.

The fixed button uses `aria-disabled`, which keeps it focusable while sending, so the submit handler has to do the refusing. The `disabled` attribute refuses by itself and takes the button out of the tab order while it is set.

What a retry with the same key gets back is the server's choice. Stripe's first API version [returns the saved answer, even a 500](https://docs.stripe.com/api/idempotent_requests), so an unconfirmed tip may need a status check and not a second press. The key also lives only in the page: after a reload the form cannot tell that a tip is pending. Raise both with whoever owns the server.

## Interview questions

### Why is disabling the button not enough? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** It stops a second press in this tab. It does not help when the answer is lost and the person tries again, or reloads. The server needs a way to recognise the same tip.

**Follow-ups**

- Where would you make the key?
- When do you make a new one?

**Red flags**

- Trusting the button alone with money.
- A new key on every attempt.

</details>

### How should money travel between the browser and the server? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** As a whole number of the smallest unit with its currency, parsed from text without floating point arithmetic. Not every currency has two decimals, so the number of places comes from the currency.

**Follow-ups**

- What changes for a currency with no decimals?
- Where do you round, if you must?

**Red flags**

- `toFixed` as the fix for stored values.
- Assuming every currency has cents.

</details>

### The server team will not add idempotency keys this quarter. What now? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Say what risk remains in numbers you can get: how often requests time out, and how many tips are repeated within a minute. Disable repeat sends in the client, show a pending state that survives a reload, and agree who refunds duplicates. Put the server change on a list with an owner.

**Follow-ups**

- What would make you block the release?
- Who decides?

**Red flags**

- Calling the client fix complete.
- Holding the release with no alternative.

</details>

## Practise

**Exercise.** Write tests for `toCents` before reading the fixed version, with at least six inputs that a real person might type.

**Expected result.** Your list includes `4.35`, `4,35`, an empty string, spaces around a number, a negative amount and three decimals. The first version fails at least three.
