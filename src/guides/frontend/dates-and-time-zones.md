---
title: "Dates, time zones and Temporal"
description: "What Date stores, why a date slips by a day, what the clock changes do, and the Temporal types that say which question you are asking."
order: 25
checked: 2026-12-28
sources:
  - name: "MDN, Date"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Date
  - name: "MDN, Temporal"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Temporal
  - name: "MDN, Temporal.ZonedDateTime"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Temporal/ZonedDateTime
cases: [date-shows-a-day-early, recurring-event-dst-drift]
book: [62-calendar-layout-and-time]
related: [frontend/forms-that-help, frontend/debugging-round]
---

## In brief

Most date bugs are one question answered with the type for another. A moment, a calendar date and a time on a wall clock in some place are three different things. `Date` only stores the first. Temporal has a type for each.

## How it works

### What Date is

A `Date` is one number: milliseconds since the start of 1970 in UTC. It has no time zone of its own. Methods such as `getDate()` read that moment in the zone of the machine running the code, so the same value can be two different days for two people.

### Three questions

- **When did it happen?** A moment: a payment, a log line. Store it as UTC.
- **Which day is it?** A birthday or a due date. No time, no zone.
- **What does the clock say there?** A meeting at 09:00 in London next spring. Keep the local time and the zone name, not an offset, because the offset changes.

### The Temporal types

`Temporal.Instant` is a moment. `Temporal.PlainDate` is a date. `Temporal.ZonedDateTime` is a moment with a time zone. Temporal became newly available across browser engines in December 2026, so check what your visitors run and load a polyfill where it is missing.

### When the clocks change

One local time can be missing, and another can happen twice. Temporal lets you choose with `disambiguation`, and `Date` picks for you in the same way as the `compatible` default. Across a clock change, adding one day keeps the wall clock time and adding 24 hours does not.

## Where it breaks in production

- `new Date('2027-05-03')` is read as midnight UTC, so it shows the day before in zones behind UTC, such as New York.
- A repeating meeting stored as UTC moves by an hour when the clocks change.
- A server and a browser in different zones render different days, and hydration complains.
- "Today" is computed on the server, in the server's zone.
- A zone saved as `+01:00` is wrong for half the year.
- Tests pass because CI runs in UTC.

## Trade-offs

- Storing UTC is simple and right for the past. For future local appointments, store the local time and the zone too, since a government can change the rules.
- A polyfill adds bytes. A date library you already ship may be enough for formatting.
- Showing the reader's zone is friendly. Show the zone's name when two people must agree.

## Interview questions

### A due date of 3 May shows as 2 May for some users. Why? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The string was parsed as midnight UTC and then read in a zone behind UTC. A due date has no time, so keep it as a date string or a `PlainDate` and never turn it into a moment.

**Follow-ups**

- How would you reproduce it on your machine?

**Red flags**

- Adding a few hours until it looks right.

</details>

### How do you store a weekly 09:00 meeting? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** As a rule in local time with a zone name such as `Europe/London`, and work out each occurrence when needed. Stored as fixed moments it drifts by an hour after a clock change.

**Follow-ups**

- Someone in Tokyo joins. What do they see?

**Red flags**

- Storing the offset instead of the zone.

</details>

### A billing job runs "every day at 01:30". What can go wrong? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** In zones that change clocks, 01:30 may not exist on one day and happen twice on another. Schedule in UTC where the hour does not matter to people, or decide which occurrence counts and make the job safe to run twice.

**Follow-ups**

- How would you test both days?

**Red flags**

- Saying the scheduler handles it, without checking how.

</details>

## Practise

**Exercise.** Paste this into the console of a current browser. It uses London's 2027 clock changes.

```js
const zone = 'Europe/London';
const meeting = (date) => Temporal.PlainDateTime.from(date).toZonedDateTime(zone);

// The clocks jump from 01:00 to 02:00 on 28 March 2027, so 01:30 does not exist.
console.log('gap      ', meeting('2027-03-28T01:30').toString());

// They fall back on 31 October, so 01:30 happens twice.
const local = Temporal.PlainDateTime.from('2027-10-31T01:30');
for (const disambiguation of ['earlier', 'later']) {
  console.log(disambiguation.padEnd(9), local.toZonedDateTime(zone, { disambiguation }).toString());
}

// "Tomorrow, same time" and "24 hours later" are not the same question.
const saturday = meeting('2027-03-27T12:00');
console.log('+1 day   ', saturday.add({ days: 1 }).toString());
console.log('+24 hours', saturday.add({ hours: 24 }).toString());

// A date on its own has no time and no zone, so it cannot slide to another day.
console.log('due      ', Temporal.PlainDate.from('2027-05-03').toString());
console.log('Date     ', new Date('2027-05-03').getDate());
```

**Expected result.** The missing 01:30 becomes 02:30 at `+01:00`. The repeated 01:30 appears once at `+01:00` and once at `+00:00`. One day later is 12:00 and 24 hours later is 13:00. The last line prints 3 where the machine is at UTC or ahead of it and 2 where it is behind, as in New York, while the plain date is the 3rd everywhere.
