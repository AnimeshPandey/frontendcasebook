---
title: "Intl: numbers, plurals, sorting and characters in every language"
description: "Formatting with string joins breaks in other languages. Intl knows digit grouping, plural forms, sort order and where one visible character ends."
order: 64
checked: 2026-12-29
sources:
  - name: "MDN, Intl"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl
  - name: "MDN, Intl.PluralRules"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/PluralRules
  - name: "MDN, Intl.Collator"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/Collator
  - name: "MDN, Intl.Segmenter"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/Segmenter
  - name: "Unicode CLDR, plural rules"
    url: https://cldr.unicode.org/index/cldr-spec/plural-rules
cases: [icu-plurals-polish, date-shows-a-day-early, numbers-sorted-as-text, names-with-accents-sort-last]
book: []
related: [frontend/right-to-left-and-long-text, frontend/dates-and-time-zones]
---

## In brief

Translating the words is part of the job. The rest is how numbers are grouped, how many plural forms there are, how names sort and what counts as one character. The `Intl` object in the browser knows these for each locale.

## How it works

### Numbers and money

`Intl.NumberFormat` places the separators, groups the digits and positions the currency sign for a locale. The locale decides the look. The currency code is a fact about the amount and must come from your data, not from the reader's language.

### Plurals

English has two forms for whole numbers. Arabic has more. `Intl.PluralRules` returns the category for a number, and your message file supplies a sentence for each category.

### Sorting

The default `sort` compares code units, so a precomposed accented letter such as `ä` lands after `z`. `Intl.Collator` sorts by the rules of a language, and those differ: Swedish puts `ä` after `z`. Its `numeric` option puts `item 9` before `item 10`.

### Characters

The `length` of a string counts UTF-16 code units. One emoji family can be eight of them. `Intl.Segmenter` splits text into the characters a person sees.

## Where it breaks in production

- A message is built as `count + ' file' + (count > 1 ? 's' : '')` and cannot be translated.
- A price is shown with the reader's currency sign on an amount in another currency.
- A character limit cuts an emoji in half.
- A list of names is sorted on the server by one rule and in the browser by another.
- A date is formatted in the server's time zone and shows the wrong day.

## Trade-offs

- Formatting on the client uses the reader's settings. Formatting on the server needs to be told the locale and zone.
- Creating a formatter has a cost, so make one and reuse it in a long list.
- The exact output of `Intl` can change between releases of its data, so tests should not depend on every space.

## Interview questions

### How would you show 1234.5 euros to a German and an English reader? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** Use `Intl.NumberFormat` with the reader's locale, `style: 'currency'` and `currency: 'EUR'`. Without the style, the currency is ignored. The separators and the position of the sign follow the locale. The currency stays the same.

**Follow-ups**

- Where does the currency come from?
- Why not `toFixed`?

**Red flags**

- Replaces the dot with a comma by hand.
- Picks the currency from the locale.

</details>

### A Swedish customer says the list is not in alphabetical order. What is wrong? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** The list is sorted by code units or by another language's rules. Sort with a collator for their locale, and make server and client agree.

**Follow-ups**

- How does this affect pagination done on the server?
- What about case?

**Red flags**

- Says sort is already alphabetical.
- Removes accents before showing names.

</details>

### Plan a product's first second language. (senior)

<details>
<summary>Answer</summary>

**Strong answer.** Move every sentence into messages with placeholders and plural categories, format numbers and dates through `Intl`, store currency and time zone as data, leave room for longer text, test with a language that stresses layout and one with more plural forms, and decide who keeps translations current.

**Follow-ups**

- How do you stop new hard coded strings?
- What about right to left?

**Red flags**

- Plans only to translate a list of words.
- Concatenates translated fragments.

</details>

## Practise

**Exercise.** Predict all ten lines. It needs only Node with its full locale data, which official builds have. Save as `intl.mjs` and run `node intl.mjs`.

```js
const show = (label, value) => console.log(label, JSON.stringify(value));

show('1.', new Intl.NumberFormat('en-IN').format(12345678));
show('2.', new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(1234.5));

const english = new Intl.PluralRules('en');
const arabic = new Intl.PluralRules('ar');
show('3.', [0, 1, 2].map((n) => english.select(n)));
show('4.', [0, 1, 2, 3, 11].map((n) => arabic.select(n)));

const words = ['z', 'ä', 'a'];
show('5.', words.toSorted());
show('6.', words.toSorted(new Intl.Collator('de').compare));
show('7.', words.toSorted(new Intl.Collator('sv').compare));
show('8.', ['item 10', 'item 9'].toSorted(new Intl.Collator('en', { numeric: true }).compare));

const family = '👩‍👩‍👧';
show('9.', [family.length, [...family].length, [...new Intl.Segmenter().segment(family)].length]);

const when = new Date('2026-12-31T20:00:00Z');
show('10.', new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }).format(when));
```

**Expected result.** `1,23,45,678`, then `1.234,50 €`. English gives `other, one, other`, and Arabic gives `zero, one, two, few, many`. The default sort is `a, z, ä`, German is `a, ä, z` and Swedish is `a, z, ä`. Then `item 9` before `item 10`, the family as `8, 5, 1`, and `1 Jan 2027, 01:30`.
