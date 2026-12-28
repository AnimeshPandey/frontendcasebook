---
title: "Accessibility law in Europe, for frontend engineers"
description: "What the European Accessibility Act covers and since when, where the EN 301 549 standard stands, and what that asks of a web product."
order: 14
checked: 2026-12-28
sources:
  - name: "EUR-Lex, Directive (EU) 2019/882"
    url: https://eur-lex.europa.eu/eli/dir/2019/882/oj
  - name: "European Commission, European Accessibility Act"
    url: https://commission.europa.eu/strategy-and-policy/policies/justice-and-fundamental-rights/disability/european-accessibility-act-eaa_en
  - name: "ETSI, EN 301 549 V4.1.1"
    url: https://www.etsi.org/deliver/etsi_en/301500_301599/301549/04.01.01_60/en_301549v040101p.pdf
  - name: "WebAIM, The WebAIM Million"
    url: https://webaim.org/projects/million/
cases: [color-contrast-not-alone, alt-text-decorative]
book: [126-accessibility-compliance-at-scale, 21-accessible-patterns]
related: [frontend/design-docs-and-decisions]
---

## In brief

This is not legal advice. It is what an engineer should know before saying "that is a legal team matter". The European Accessibility Act has applied since 28 June 2025 to a list of products and services, including e-commerce, banking and e-books sold to consumers in the EU.

## How it works

### What it covers

The directive lists products and services, not websites in general. E-commerce is on the list. It means a website or mobile service a consumer uses to make a contract, and that includes selling goods online as well as services. Microenterprises that provide services, under 10 people and at most 2 million euros turnover or balance sheet, are exempt for those services. Each country writes it into its own law and enforces it. There are also limits, including an exception for a disproportionate burden and some transition periods, so check your own case with someone who can advise.

### The standard

EN 301 549 turns the duties into testable requirements. Version 4.1.1, adopted in August 2026, aligns its web, document and software clauses with WCAG 2.2 and adds an annex for this directive. A harmonised standard gives a presumption of conformity once it is cited in the EU Official Journal. Check whether that has happened before you rely on it.

### What to do in a product

Treat WCAG 2.2 AA as the working target for web pages, test the whole journey (search, buy, pay, get help), publish what you know is not yet accessible, and keep the evidence: what was tested, how and when.

## Where it breaks in production

- The home page is audited and the checkout, the part that is sold, is not.
- A third party payment or chat frame fails, and nobody owns it.
- An automated scanner reports zero and keyboard users cannot open the menu.
- A redesign ships without the checks the old pages had.
- PDF invoices and emails are forgotten.

## Trade-offs

- Fixing components fixes many pages at once and takes design system time.
- Automated checks are cheap and find only part of the problems. Manual testing with a keyboard and a screen reader is slower and necessary.
- Waiting for legal certainty costs more than building to WCAG 2.2 now.

## Interview questions

### What are the most common failures on real pages? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** WebAIM reports low contrast text, missing alternative text, missing form labels, empty links, empty buttons and no document language. Most are cheap to fix in the component where they start.

**Follow-ups**

- How do they get in through a component library?

**Red flags**

- Answering only with ARIA attributes.

</details>

### A product manager says the accessibility law only applies to public bodies. Is that right? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** No. A separate directive from 2016 covers public sector websites and apps. The 2019 Act reaches private businesses that sell listed products and services to consumers, including e-commerce.

**Follow-ups**

- Who is exempt?

**Red flags**

- Stating a fine or a deadline from memory.

</details>

### How do you make accessibility hold across many teams? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Accessible components with tests, checks in CI that block new failures, manual journey tests on a schedule, an owner for third parties, a public statement with known gaps and dates, and a channel where users can report barriers.

**Follow-ups**

- What evidence would you keep?

**Red flags**

- A yearly audit as the only control.

</details>

## Practise

**Exercise.** A first pass for five of the six common failures. It does not check contrast, the most common one. Paste it into the browser console on a page you own.

```js
// Paste in the console. A first pass only: it misses most accessibility problems.
const named = (el) => (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.title || el.textContent.trim()
  || [...el.querySelectorAll('img[alt]')].map((i) => i.alt).join('').trim()) !== '';
const report = {
  'page without a language': document.documentElement.lang ? 0 : 1,
  'images with no alt attribute': document.querySelectorAll('img:not([alt])').length,
  'links with no name': [...document.querySelectorAll('a[href]')].filter((a) => !named(a)).length,
  'buttons with no name': [...document.querySelectorAll('button')].filter((b) => !named(b)).length,
  'fields with no label': [...document.querySelectorAll('input:not([type=hidden]):not([type=submit]):not([type=button]):not([type=reset]):not([type=image]), select, textarea')]
    .filter((f) => !(f.labels?.length || f.getAttribute('aria-label') || f.getAttribute('aria-labelledby') || f.title)).length,
};
console.table(report);
```

**Expected result.** A table of four counts and a language flag. A zero is not a pass: it does not look at contrast, focus, order or what a screen reader says. Take one non-zero row, find the component that produces it and fix it there.
