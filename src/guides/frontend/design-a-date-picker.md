---
title: "Design a date picker without being a day wrong"
description: "A calendar date is not a moment in time. Keep year, month and day as they are, add days with the calendar, and ask what the native input already does."
order: 67
checked: 2026-12-29
sources:
  - name: "MDN, Date"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Date
  - name: "MDN, input type date"
    url: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/date
  - name: "WAI-ARIA Authoring Practices: date picker dialog"
    url: https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/
  - name: "MDN, Intl.Locale getWeekInfo"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/Locale/getWeekInfo
cases: [date-shows-a-day-early, the-date-that-arrived-as-text, the-year-that-was-valid-every-other-time]
book: [62-calendar-layout-and-time]
related: [frontend/dates-and-time-zones, frontend/numbers-dates-and-words-for-everyone]
---

## In brief

A birthday or a check-in day is a square on a calendar. `Date` holds a moment. Most date picker bugs come from mixing the two.

## How it works

### Native first

`<input type="date">` gives a picker and keyboard entry, and its `value` is always `YYYY-MM-DD` whatever the person sees. Build your own only when it cannot do what you need, such as ranges or unavailable days.

### The value

Keep the chosen day as `YYYY-MM-DD` text or as three numbers. A date-only string given to `new Date` is read as UTC midnight, which is the day before west of Greenwich.

### Arithmetic

Add days by giving `new Date` the year, month and day. Some days have 23 or 25 hours, so adding multiples of 24 hours drifts. Adding a month can overflow: 31 January plus one month lands in March.

### The grid

Which day starts the week depends on the locale. A custom picker is a dialog with a grid: arrows move by day and week, Page Up and Page Down by month, and typing a date must still work.

## Where it breaks in production

- The chosen day is stored as a timestamp and shows as the day before for some people.
- A range that counts nights as milliseconds divided by 24 hours gives a fraction.
- Next month from 31 January skips February.
- The week starts on Sunday for everyone.
- The only way to enter a birth year is to click back month by month.

## Trade-offs

- The native input is accessible and hard to style.
- A custom grid does ranges and prices per day, and you own keyboard, focus and screen reader support.
- A date library handles calendars and arithmetic and adds weight.

## Interview questions

### How do you send a chosen date to the server? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** As `YYYY-MM-DD` when it means a calendar day. A timestamp with a zone is for a moment, such as when a meeting starts.

**Follow-ups**

- What does the date input give you?
- What goes wrong with toISOString?

**Red flags**

- Sends the locale formatted string.
- Sends milliseconds for a birthday.

</details>

### A hotel booking shows one night less in some weeks of the year. Why? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** The nights are computed from milliseconds, and a week where clocks change has a day of 23 or 25 hours. Count calendar days from the date parts, for example with UTC dates built from them.

**Follow-ups**

- How would you test it?
- Which time zone would you set?

**Red flags**

- Rounds and moves on without saying why.
- Blames the server.

</details>

### Design a range picker for a booking site. (senior)

<details>
<summary>Answer</summary>

**Strong answer.** Values as calendar dates, the venue's zone for "today", unavailable days from the server with a reason, typed entry as well as the grid, the grid keys from the pattern, both months on wide screens and one on narrow, and the range announced in words.

**Follow-ups**

- What if availability changes while open?
- How do you handle other calendars?

**Red flags**

- Has no typed entry.
- Ignores whose midnight it is.

</details>

## Practise

**Exercise.** Predict all five lines. It needs only Node, and sets the time zone itself. Save as `dates.mjs` and run `node dates.mjs`.

```js
process.env.TZ = 'America/New_York';

const fromDateOnly = new Date('2027-03-01');
const fromParts = new Date(2027, 2, 1);
console.log('1.', fromDateOnly.getDate(), fromParts.getDate());

const jan31 = new Date(2027, 0, 31);
jan31.setMonth(jan31.getMonth() + 1);
console.log('2.', jan31.getMonth() + 1, jan31.getDate());

// The day clocks go forward in New York has 23 hours.
const before = new Date(2027, 2, 14);
const after = new Date(2027, 2, 15);
console.log('3.', (after - before) / 3_600_000);

// Clocks go back on 7 November 2027, so that day has 25 hours.
const sunday = new Date(2027, 10, 7);
const addDays = (date, n) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + n);
console.log('4.', new Date(sunday.getTime() + 24 * 3_600_000).getDate(), addDays(sunday, 1).getDate());

const firstDay = (tag) => {
  const locale = new Intl.Locale(tag);
  return (locale.getWeekInfo?.() ?? locale.weekInfo).firstDay; // 1 is Monday, 7 is Sunday
};
console.log('5.', firstDay('en-US'), firstDay('en-GB'));
```

**Expected result.** `28 1`: the date-only string is the last day of February in New York. `3 3`: one month after 31 January is 3 March. `23` hours in the day the clocks go forward. `7 8`: adding 24 hours on the day they go back stays on the 7th. `7 1`: the week starts on Sunday in the US and Monday in Britain.
