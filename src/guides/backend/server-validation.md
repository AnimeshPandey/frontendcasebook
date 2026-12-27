---
title: Validating input on the server
description: "Accept the fields you expect and nothing else: how an update request makes itself admin, and errors a form can show next to the right field."
order: 16
checked: 2026-12-27
sources:
  - name: "OWASP: Input validation cheat sheet"
    url: https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html
  - name: "OWASP: Mass assignment cheat sheet"
    url: https://cheatsheetseries.owasp.org/cheatsheets/Mass_Assignment_Cheat_Sheet.html
  - name: "RFC 9457: Problem Details for HTTP APIs"
    url: https://www.rfc-editor.org/rfc/rfc9457.html
related:
  - backend/api-design
  - backend/authorization-and-multi-tenancy
  - backend/ssrf-and-outbound-requests
---

## In brief

A browser form is a convenience. Anyone can send your server any body, so the server decides which fields exist, what type each is and whether the value makes sense. Copy the fields you expect into a new object and use only that.

## How it works

Check shape first: types, lengths, ranges and allowed values. Then check meaning: the end date is after the start, the country offers that plan. Permission is a separate question from validity. A well formed `role` field is still not the caller's to set.

Copying the whole body onto a record is called mass assignment. Save this as `unsafe.mjs`:

```js
const user = { id: 7, name: 'Asha', role: 'member' };
Object.assign(user, JSON.parse('{"name":"Asha R","role":"admin","__proto__":{"canRefund":true}}'));
console.log(user.role, user.canRefund);
```

It prints:

```text
admin true
```

One request changed the role and replaced the object's prototype. The fix names what may change. Save this as `update.mjs`:

```js
// no control characters, no unpaired surrogates, and something other than spaces and invisible marks
const text = (v, max) => typeof v === 'string' && v.length <= max && v.isWellFormed()
  && !/\p{Cc}/u.test(v) && /[^\s\p{Cf}]/u.test(v);
const RULES = {
  name: (v) => text(v, 80), // 80 UTF-16 units, the way .length counts
  newsletter: (v) => typeof v === 'boolean',
};
const problem = (errors) => ({
  type: 'https://api.example.com/problems/invalid-fields',
  title: 'Some fields were not accepted',
  status: 422,
  errors,
});

export function parseUpdate(body) {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return { problem: problem([{ field: '', message: 'Send a JSON object.' }]) };
  }
  const value = {};
  const errors = [];
  for (const key of Object.keys(body)) {
    if (!Object.hasOwn(RULES, key)) errors.push({ field: key.slice(0, 40), message: 'This field cannot be changed here.' });
    else if (!RULES[key](body[key])) errors.push({ field: key, message: 'Check this value.' });
    else value[key] = body[key];
  }
  return errors.length ? { problem: problem(errors.slice(0, 10)) } : { value };
}
```

Save this as `update-check.mjs`:

```js
import { parseUpdate } from './update.mjs';

for (const raw of [
  '{"name":"Asha R","newsletter":true}',
  '{"role":"admin"}',
  '{"__proto__":{"canRefund":true}}',
  '{"name":["a","b"]}',
  '{"name":"   "}',
  '{"name":"\\u200b"}',
  '{"name":"a\\u0000b"}',
  '[1]',
]) {
  const { value, problem } = parseUpdate(JSON.parse(raw));
  console.log(raw, value ? 'ok' : problem.errors.map((e) => `${e.field}: ${e.message}`).join(' '));
}
```

It prints:

```text
{"name":"Asha R","newsletter":true} ok
{"role":"admin"} role: This field cannot be changed here.
{"__proto__":{"canRefund":true}} __proto__: This field cannot be changed here.
{"name":["a","b"]} name: Check this value.
{"name":"   "} name: Check this value.
{"name":"\u200b"} name: Check this value.
{"name":"a\u0000b"} name: Check this value.
[1] : Send a JSON object.
```

Send the problem object as `application/problem+json`. RFC 9457 lets a problem type define extra members such as `errors`, so give the type your own address and document it. A form can map each error to its field.

## Where it breaks in production

### The body is too big to parse safely

Limit the size of a request before reading it into memory and parsing it.

### The check is only in the browser

Client checks give quick feedback and are easy to skip. Repeat every rule that matters on the server.

### A new column becomes writable

With a list of blocked fields, the next field added is open by default. List what is allowed.

### The rule rejects real people

Names have apostrophes, spaces and every script. Block what you cannot store, not what looks unusual to you. Validation does not replace parameterised queries or output encoding.

### The error says too much

Name the field and what to fix. Do not return stack traces, queries or whether someone else's record exists.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Reject unknown fields | Mistakes and attacks surface | Old or eager clients break |
| Ignore unknown fields | Forgiving | A typo silently does nothing |
| A schema library | One definition for types and checks | A dependency and its defaults to learn |
| Share the schema with the client | Rules match | The server still has to run them |

## Interview questions

### The form already validates. Why again on the server? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The server cannot know the request came from that form. Scripts, old app versions and attackers call the API directly.

**Follow-ups**

- What is the browser check for, then?

**Red flags**

- ‘Users cannot change the request.’

</details>

### A user became an admin through the profile endpoint. What happened and what do you fix? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The handler copied the body onto the record. Replace it with an allowed list per endpoint and role, add a test that sends protected fields, check other handlers for the same pattern and review the audit log for past use.

**Follow-ups**

- How do you stop it coming back?

**Red flags**

- Removing only `role` from the body.

</details>

### Where should validation rules live in a system with web, mobile and partner clients? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The server owns them and publishes them, for example as an OpenAPI or JSON Schema description that clients generate from. Errors carry stable codes, so clients do not match on message text. Rules that need data stay on the server. Tightening a rule is a breaking change, so measure who would fail before enforcing it.

**Follow-ups**

- How do you roll out a stricter rule?

**Red flags**

- Each client inventing its own rules.

</details>

## Practise

**Exercise.** Add a `plan` field that only an owner may change, with values `free` and `pro`.

**Expected result.** A member sending `plan` gets a refusal and nothing changes. An owner sending `enterprise` is told to check the value. Tests cover both.
