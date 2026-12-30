---
title: "Design a form built from a schema"
description: "A schema says which data is valid, not how to ask for it. Empty strings count as present, numbers arrive as text and formats can go unchecked."
order: 81
checked: 2026-12-30
sources:
  - name: "JSON Schema: validation vocabulary, draft 2020-12"
    url: https://json-schema.org/draft/2020-12/json-schema-validation
  - name: "Ajv: format validation"
    url: https://ajv.js.org/guide/formats.html
  - name: "Ajv: security considerations"
    url: https://ajv.js.org/security.html
  - name: "WCAG 2.2: status messages"
    url: https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html
cases: [the-save-button-that-did-nothing, the-form-that-emptied-itself, cognitive-load-error-recovery, finite-state-machines-ui]
book: []
related: [frontend/forms-that-help, frontend/design-a-component-api]
---

## In brief

A form generator reads a description of fields and draws them. Keep two descriptions: the schema for what data is valid, and a layout file for how to ask. Then convert what inputs give you before you validate it, and validate again on the server.

## How it works

### Two files

```js
const schema = { type: 'object', required: ['email'], properties: { email: { type: 'string' }, seats: { type: 'integer' } } };
const layout = [
  { field: 'email', label: 'Work email', widget: 'email' },
  { field: 'seats', label: 'Seats', widget: 'number', hint: 'You can change this later' },
];
```

The schema can be shared with the server. Labels, order, hints and widgets belong to the form and change for other reasons. Draw only widgets from a list you wrote. A schema is data, and data must not be able to name a component, a script or a piece of HTML.

### Between the inputs and the validator

An input gives text. An empty text box gives an empty string, and `required` only asks whether the property is there, so an empty string satisfies it. Drop empty values first, then convert the rest. `Number('')` is `0`, so converting first turns a blank box into a real answer. A checkbox becomes true or false, and one that must be ticked, such as accepting terms, also needs `const: true`, because `false` is a value.

`format`, as in `"format": "email"`, is a note by default in draft 2020-12. A validator has to be told to enforce it, and libraries differ. Check what yours does with a bad value rather than assume.

### Errors

A validator reports a path and a keyword. Turn them into a sentence written for the field, show it beside the field, and list all errors at the top with links that move focus. "must match pattern" is not a message for a person. After submit, put focus on the summary or the first field in error.

### Conditions and versions

Fields that depend on other answers are where generators grow hard. Decide which conditions you support, and test the hidden states: a hidden required field blocks submit with nothing to see. Send the schema version with the data, so the server knows which rules the person saw.

## Where it breaks in production

- A required field accepts an empty string.
- A number arrives as `"3"` and is rejected, with a message about integers.
- `format` is assumed to check email addresses and does not.
- The schema gains a field type the form does not know, and the field is silently missing.
- A hidden field is still required and Submit appears to do nothing.
- The browser and the server validate against different versions.

## Trade-offs

- A generator pays off with many similar forms. For five forms, writing them is cheaper and clearer.
- One schema with layout hints inside is compact and ties the server to the screen. Two files can drift.
- Validating in the browser gives quick feedback. Only the server's answer counts.

## Interview questions

### The schema says email is required. The form submits an empty one. Why? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** `required` checks that the property exists. An untouched text input gives an empty string, which exists. Drop empty strings before validating or require a minimum length.

**Follow-ups**

- What about a field with only spaces?
- What does an empty number input give you?

**Red flags**

- Says `required` rejects empty strings.
- Validates only in the browser.

</details>

### How do you show the validator's errors? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** Map each path to a field and each keyword to a message written for that field. Show it next to the field and tie it with `aria-describedby`. After submit, give a summary with links and move focus there. Do not remove what the person typed.

**Follow-ups**

- When do you validate while typing?
- How do you handle an error that belongs to no single field?

**Red flags**

- Shows the raw validator output.
- Uses only red borders.

</details>

### Product managers should change forms without a release. Design it. (senior)

<details>
<summary>Answer</summary>

**Strong answer.** A versioned schema and layout stored as data, an allow list of widgets, a preview, and checks that run before publishing: every field has a label and a known widget, and no required field is unreachable. The server validates against the version the submission names. Treat a schema like code: Ajv trusts one as much as your own code. Check it when it is published and build the validators then, so that the browser does not build code from data, which a strict Content Security Policy blocks. Plan how to remove a field that old clients still send, and how to roll back.

**Follow-ups**

- What can a bad schema break, and who notices?
- What may the schema never contain?

**Red flags**

- Stores functions or HTML in the schema and runs them.
- Has no versions.

</details>

## Practise

**Exercise.** An untouched email box and a typed number are validated. Predict which rule fails. It needs `npm i ajv@8`. Save as `schema.mjs` and run `node schema.mjs`.

```js
import Ajv from 'ajv/dist/2020.js';

const schema = {
  type: 'object',
  required: ['email', 'seats'],
  properties: {
    email: { type: 'string', format: 'email' },
    seats: { type: 'integer', minimum: 1 },
  },
};

const ajv = new Ajv({ allErrors: true, validateFormats: false });
const validate = ajv.compile(schema);
validate({ email: '', seats: '3' });
console.log(validate.errors.map((e) => `${e.instancePath} ${e.message}`));
console.log('empty email accepted:', validate({ email: '', seats: 3 }));
console.log('"nonsense" accepted:', validate({ email: 'nonsense', seats: 3 }));
try {
  new Ajv().compile(schema);
} catch (error) {
  console.log('default settings:', error.message);
}
```

**Expected result.** With Ajv 8.21.0:

```
[ '/seats must be integer' ]
empty email accepted: true
"nonsense" accepted: true
default settings: unknown format "email" ignored in schema at path "#/properties/email"
```

The empty email is not reported at all. With formats turned off, "nonsense" passes, as the specification's default allows. Ajv with its default settings stops instead, and asks for the format to be provided, which the `ajv-formats` package does.
