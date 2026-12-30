---
title: "One front end, many brands: tenant themes that stay readable and separate"
description: "Serving many customers from one app means themes from data, contrast you check rather than hope for, and caches that never mix two tenants."
order: 78
checked: 2026-12-30
sources:
  - name: "WCAG 2.2: Understanding contrast (minimum)"
    url: https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html
  - name: "CSS Custom Properties for Cascading Variables"
    url: https://www.w3.org/TR/css-variables-1/
  - name: "Azure Architecture Center: multitenant solutions"
    url: https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/overview
cases: [theme-flashes-on-load, dark-mode-tokens, one-query-forgot-the-tenant]
book: [41-theming-runtime-cost, 97-multi-tenant-saas-frontends]
related: [frontend/design-handoff-and-tokens, frontend/right-to-left-and-long-text, frontend/permissions-in-the-interface]
---

## In brief

A tenant is a customer, usually many users from one organisation. One front end serving many of them has to look like each, keep their data apart and survive content none of your designers saw.

## How it works

### Themes are data

Put each brand's choices in a small set of custom properties on the root element, such as `--brand` and `--brand-label`. Custom properties inherit and follow the cascade, so components need no knowledge of tenants. Accept only values you can validate, such as a six digit hex colour, because this is input from a customer going into your styles.

### Contrast is computable

Text needs 4.5 to 1 against its background, or 3 to 1 when large. A label on a solid brand colour can always pass: the ratios against white and against black multiply to 21, so one of them is at least 4.58. The trouble is the brand colour on a white page: as text it needs 4.5 to 1, and as a focus ring or a needed border 3 to 1. A pale yellow passes neither. Derive a darker shade for that use, or keep brand colour for fills.

### Knowing the tenant early

Resolve it from the host name or the session on the server and send the theme with the page. Fetching it afterwards shows your default brand first, to someone else's customer.

### Keeping them apart

Anything keyed by user or path also needs the tenant: client caches, local storage, service worker caches and the CDN key.

## Where it breaks in production

- The wrong logo flashes before the theme loads.
- A CDN caches one tenant's page and serves it to another.
- Switching organisation shows the previous one's list from the client cache.
- A pale brand colour makes links unreadable.
- One `if (tenant === ...)` becomes two hundred, and no release is safe.
- A long organisation name breaks the header.

## Trade-offs

- Tokens keep tenants cheap to add. Customers will ask for things tokens cannot express.
- Runtime themes need one build. Build time themes are fast and multiply your builds.
- Adjusting a colour for contrast protects readers. Tell the customer, who chose that exact colour.

## Interview questions

### How would you let each customer set a primary colour? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** Store it as data, set it as a custom property on the root element and use that property in components. Validate the value and choose the label colour by contrast.

**Follow-ups**

- Where do you set it so there is no flash?
- What if the colour is very light?

**Red flags**

- Ships one stylesheet per customer by hand.
- Injects whatever string was saved.

</details>

### After switching organisation a user briefly sees the other one's invoices. Why? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** The client cache is keyed by the query without the organisation, so it serves the old entry while refetching. Put the tenant in every cache key, or create a new cache on switch, and cancel requests that are still in flight.

**Follow-ups**

- What other stores could do the same?
- How would you test it?

**Red flags**

- Adds a spinner over the old data.
- Reloads and calls it fixed without finding the key.

</details>

### A customer wants a different checkout from everyone else. What do you do? (senior)

<details>
<summary>Answer</summary>

**Strong answer.** Find the general need behind it. Offer it as configuration or an extension point with a contract, available to any tenant. If it truly is unique, isolate it behind one interface with an owner and a price, not conditions spread through shared code.

**Follow-ups**

- How do you test combinations?
- When do you say no?

**Red flags**

- Forks the repository at once.
- Adds `if` statements wherever needed.

</details>

### How do you release safely to hundreds of tenants at once? (staff)

<details>
<summary>Answer</summary>

**Strong answer.** Roll out by tenant in rings, starting with internal and tolerant ones. Keep per tenant error and performance views, since an average hides one broken customer. Check themes automatically for contrast and take screenshots for a sample with extreme names, scripts and colours.

**Follow-ups**

- One tenant is on a locked version for an audit. How?
- Who decides to roll back?

**Red flags**

- Watches only the overall error rate.
- Tests with one default theme.

</details>

## Practise

**Exercise.** Predict which of the four colours can be used as text on white, and the last line. Save as `brand.mjs` and run `node brand.mjs`.

```js
// Pick black or white text on a tenant's brand colour, and check the brand used as text.
const channel = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => channel(parseInt(hex.slice(i, i + 2), 16) / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a, b) => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
};

for (const brand of ['#1d4ed8', '#facc15', '#ff6b00', '#777777']) {
  const onWhite = contrast(brand, '#ffffff');
  const onBlack = contrast(brand, '#000000');
  const label = onWhite > onBlack ? 'white' : 'black';
  console.log(brand, `label ${label} ${Math.max(onWhite, onBlack).toFixed(2)}`, `| as text on white ${onWhite.toFixed(2)} ${onWhite >= 4.5 ? 'passes' : 'fails'}`);
}

// The lowest over every grey. Some colours get down to 4.58.
let worst = 21;
for (let v = 0; v < 256; v++) {
  const grey = `#${v.toString(16).padStart(2, '0').repeat(3)}`;
  worst = Math.min(worst, Math.max(contrast(grey, '#ffffff'), contrast(grey, '#000000')));
}
console.log('lowest best label ratio:', worst.toFixed(2));
```

**Expected result.** Only `#1d4ed8` passes as text on white (6.70). `#facc15` takes a black label (13.71) and gives 1.53 as text. `#ff6b00` takes black (7.36) and gives 2.86. `#777777` takes black (4.69) and just fails as text at 4.48. `lowest best label ratio: 4.61`: over every grey, one of black or white always passes on the background.
