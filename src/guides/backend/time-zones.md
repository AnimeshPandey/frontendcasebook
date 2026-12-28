---
title: "Dates, times and time zones"
description: "Store instants in UTC and local plans with their zone: daylight saving, times that never happen, dates without times and what databases keep."
order: 51
checked: 2026-12-28
sources:
  - name: "PostgreSQL: date and time types"
    url: https://www.postgresql.org/docs/current/datatype-datetime.html
  - name: "IANA: time zone database"
    url: https://www.iana.org/time-zones
  - name: "RFC 3339: date and time on the internet"
    url: https://www.rfc-editor.org/rfc/rfc3339.html
related:
  - backend/schema-design
  - backend/queues-and-delivery
  - backend/api-design
---

## In brief

There are three different things: an instant that happened, a time on somebody's wall clock and a plain date. Most date bugs come from storing one as another.

## How it works

- **Instants,** such as when a payment was made: store in UTC and convert for display.
- **Future local plans,** such as a 09:00 meeting: store the date, the time and the zone name. Rules change, so work out the instant close to when you need it.
- **Plain dates,** such as a birthday: store a date with no time and no zone.
- **Use zone names** like `Europe/London`, not fixed offsets. The IANA database holds their history and is updated as governments change rules.
- **Know your column.** PostgreSQL `timestamptz` converts to UTC and does not keep the zone you sent.
- **Exchange instants** as RFC 3339 strings with an offset or `Z`.

Save this as `zones.mjs`.

```js
// "Every day at 09:00 in London" is not the same as "every 24 hours".
const show = (instant, zone) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: zone, dateStyle: 'short', timeStyle: 'short' }).format(instant);

// The clock reading in a zone, expressed as if it were UTC.
function wallClock(instant, zone) {
  const format = new Intl.DateTimeFormat('en-US', {
    timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  });
  const p = Object.fromEntries(format.formatToParts(instant).map((x) => [x.type, x.value]));
  return Date.UTC(+p.year, p.month - 1, +p.day, +p.hour, +p.minute);
}

// The instant at which clocks in the zone read this date and time.
function instantFor(date, time, zone) {
  const wanted = Date.parse(`${date}T${time}:00Z`);
  const offsetAt = (t) => wallClock(new Date(t), zone) - t;
  return new Date(wanted - offsetAt(wanted - offsetAt(wanted)));
}

const first = instantFor('2027-03-27', '09:00', 'Europe/London');
const plus24 = new Date(first.getTime() + 24 * 3600 * 1000);
console.log('first meeting       ', show(first, 'Europe/London'));
console.log('24 hours later      ', show(plus24, 'Europe/London'));
console.log('09:00 the next day  ', instantFor('2027-03-28', '09:00', 'Europe/London').toISOString());
console.log('01:30 never happens ', show(instantFor('2027-03-28', '01:30', 'Europe/London'), 'Europe/London'));
console.log('a date as midnight  ', show(new Date('2027-03-01'), 'America/New_York'));
```

It prints:

```text
first meeting        27/03/2027, 09:00
24 hours later       28/03/2027, 10:00
09:00 the next day   2027-03-28T08:00:00.000Z
01:30 never happens  28/03/2027, 02:30
a date as midnight   28/02/2027, 19:00
```



## Where it breaks in production

- **Adding 24 hours** across a clock change moves a daily event by an hour.
- **A wall time that does not exist,** or happens twice.
- **A date parsed as midnight UTC** showing as the day before further west.
- **A server's local zone** leaking into results.
- **Stored offsets** that are wrong after a rule change.
- **A nightly job at 01:30** that skips one day a year and runs twice on another.

## Trade-offs

| Store | Good for | Weak for |
|---|---|---|
| UTC instant | Things that happened | Future local plans |
| Local time and zone | Meetings, reminders, opening hours | Sorting across zones needs conversion |
| Date only | Birthdays, billing days | Exact moments |
| Offset only | Recording what a clock showed | The next clock change |

## Interview questions

### How do you store a recurring 09:00 reminder? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** As the local time, the zone name and the rule for repeating. Compute each next instant from those, so clock changes and rule changes are handled. Say what happens when the time does not exist that day.

**Follow-ups**

- The user travels. What then?
- How do you schedule the job?

**Red flags**

- Storing one UTC time and adding 24 hours
- Storing an offset

</details>

### A user sees their booking one day early. Why? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A date was turned into a timestamp at midnight UTC and displayed in a zone behind it. Keep it as a date end to end, or format it in UTC if it must travel as a timestamp.

**Follow-ups**

- Where is the conversion?
- How do you test it?

**Red flags**

- Adding one day
- Blaming the browser

</details>

### What do you do about a billing run at 01:30 local time? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Avoid local times that can be skipped or repeated: schedule in UTC or pick a safe hour, make the job idempotent per billing period and record which periods ran.

**Follow-ups**

- How do you catch a missed run?
- What is the period key?

**Red flags**

- Trusting the scheduler
- No idempotency

</details>

## Practise

**Exercise.** In `zones.mjs`, use `Asia/Kolkata` for `first` and in the first two `show` calls.

**Expected result.** Both lines read 09:00. Without a clock change, adding 24 hours and "the same time next day" agree, which is why this bug hides in some countries.
