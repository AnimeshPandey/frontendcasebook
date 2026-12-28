---
title: "Right to left and translated text"
description: "Logical CSS properties, direction for text you did not write, numbers by locale, and a cheap way to find layouts that break when translated."
order: 31
checked: 2026-12-28
sources:
  - name: "MDN, dir attribute"
    url: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/dir
  - name: "MDN, bdi element"
    url: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/bdi
  - name: "MDN, CSS logical properties and values"
    url: https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Logical_properties_and_values
  - name: "W3C, Inline markup and bidirectional text"
    url: https://www.w3.org/International/articles/inline-bidi-markup/
  - name: "W3C, Text size in translation"
    url: https://www.w3.org/International/articles/article-text-size.en
  - name: "MDN, Intl.NumberFormat"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat
cases: [i18n-rtl-regression, logical-properties-rtl, icu-plurals-polish]
book: [34-icu-messages]
related: [frontend/forms-that-help]
---

## In brief

A layout built for English assumes two things: reading starts on the left, and words are about as long as yours. Arabic and Hebrew break the first. German and many short labels break the second. Both are cheap to handle early and slow to retrofit.

## How it works

### Say start and end, not left and right

Logical properties follow the direction of the text. `margin-inline-start` is a left margin in English and a right margin under `dir="rtl"`.

```css
.row {
  margin-inline-start: 2rem; /* the reading start */
  padding-inline: 1rem 0;    /* start, then end */
  text-align: start;
}
```

Set the direction in HTML, with `dir="rtl"` on the root for a right to left language, together with `lang`. Direction is part of the content.

### Text you did not write

A name or a title from your database may run the other way from the page. Without isolation, the numbers and punctuation around it can jump to the wrong side. Wrap it in `<bdi>`, or put `dir="auto"` on the element that holds only that text. `auto` takes the direction from the first character with a strong direction.

```html
<p>Reply from <bdi>إيان</bdi>: 3 new</p>
```

### Numbers and dates by locale

`Intl` knows the separators and grouping. Do not join strings yourself. Save this as `pseudo.mjs`; the first half is used further down.

```js
// Stand-in "translation": accented, longer, and wrapped in brackets.
const accents = { a: 'á', e: 'é', i: 'í', o: 'ó', u: 'ú' };

export function pseudo(message) {
  // Leave {placeholders} alone, or the message stops working.
  const out = message.replace(/\{[^}]*\}|[aeiou]/g, (hit) => accents[hit] ?? hit);
  // Short strings grow the most, so they get the most padding.
  const extra = message.length <= 10 ? message.length : Math.ceil(message.length / 3);
  const padding = '~'.repeat(extra);
  return `[${out}${padding}]`;
}

console.log(pseudo('Delete {count} files'));
for (const locale of ['en-US', 'de-DE', 'en-IN']) {
  console.log(locale, new Intl.NumberFormat(locale).format(1234567.5));
}
```

`node pseudo.mjs` prints:

```text
[Délété {count} fílés~~~~~~~]
en-US 1,234,567.5
de-DE 1.234.567,5
en-IN 12,34,567.5
```

## Where it breaks in production

### The button that was exactly wide enough

Translated text is usually longer, and short strings grow the most. A W3C article passes on an IBM guideline: English strings of up to 10 characters grow to two or three times their length on average, and strings over 70 characters to about 1.3 times. Let boxes grow and text wrap.

### Found too late

Translations arrive near the release. A pseudo language, like the function above, shows clipped text on the first day. Brackets show where a string was cut, and plain English left on screen shows a string nobody extracted. It handles simple placeholders only. For ICU messages with plural branches, transform the text parts of the parsed message.

### Sentences built from pieces

`"You have " + count + " files"` fixes the word order and the plural. Keep the whole sentence as one message with placeholders, and let the message format pick the plural form.

### Icons that point

An arrow for "back" should mirror. A clock or a play button usually should not. Decide icon by icon.

## Trade-offs

Logical properties cost nothing in new code, and converting an old stylesheet takes testing in both directions. Mirroring a whole design is not enough for charts, maps and media controls, which need a decision each. Testing every locale by eye does not scale, so test one right to left language and one long one, and add screenshot checks for the pages that matter.

## Interview questions

### What changes for a right to left language? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Set lang and dir on the page, use logical properties so that spacing and alignment follow, mirror icons that show direction, and isolate text from users with bdi or dir="auto".

**Follow-ups**

- What does flexbox do under dir="rtl"?
- Which icons stay as they are?

**Red flags**

- Flipping the page with a CSS transform.
- A second stylesheet full of overrides.

</details>

### A label is clipped in German. What do you change? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Remove the fixed width or height, let the text wrap, and let neighbours move. Then add a pseudo language to the build so the next one shows up before translation.

**Follow-ups**

- The design says one line. Now what?
- Why not use a smaller font for German?

**Red flags**

- Cutting the text with an ellipsis and hiding the meaning.
- Asking translators for shorter words as the only fix.

</details>

### How would you add translation to a large app? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Extract whole messages with context for translators, pick a message format that handles plurals, load one locale at a time, fail the build on keys missing from the source language, fall back to it for missing translations, and give each team ownership of its strings. Start with a pseudo locale, so layout work does not wait for translators.

**Follow-ups**

- Who owns a shared string used by two teams?
- How do you ship a new string before it is translated?

**Red flags**

- Building sentences from fragments.
- Loading every language in the first bundle.

</details>

## Practise

**Exercise.** Make `pseudo` also leave text between `<` and `>` alone, so that markup inside a message survives. Add a test with `<em>now</em>`.

**Expected result.** The output still contains `<em>` and `</em>` unchanged, and the word between them is accented.
