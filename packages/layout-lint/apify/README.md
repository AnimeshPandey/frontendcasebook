# Layout Lint: find layouts that break on real data

Layouts break on data nobody tried: a 100-character name, a token with no spaces, a 12-digit total, Arabic, emoji. Layout Lint opens each of your pages in Chromium at each width you choose and reports two kinds of fault:

- each element that makes the page scroll sideways or pushes content past the edge;
- each box that hides text with `overflow: hidden` and no ellipsis.

Each finding names the element by its CSS path, the width, how many pixels are lost and the likely cause, such as a flex item that will not shrink below its content.

Give it an API pattern and it first rewrites your site's JSON responses into worst-case data, then checks each page once per worst case. It needs no baseline screenshots: the rules are box geometry, so the first run is useful.

## How to use it

1. Add the pages to check under **Pages**. Each must be reachable from the public internet: a staging site works, `localhost` does not.
2. Keep the default **Widths** (320, 375, 768 and 1440 px) or set your own.
3. To test worst-case data, set **API to rewrite** to a pattern such as `**/api/**`, and pick **Worst cases**, or leave them empty for all 13: Long text, No spaces, Empty, No items, One letter, Huge numbers, Negative numbers, Not Latin with emoji, Right to left, Far dates, One item, 40 items and Nulls.
4. Run it. The **Pages** view lists each page with its fault count; the **Findings** view has one row per fault.

## Pricing

You pay for each page checked: one result in the dataset is one page at one worst case, checked at every width you chose. A page that fails to load is not charged; it is listed in the `FAILED` record of the run's key-value store instead. The run stops before it would pass the maximum cost you set for the run, so 10 pages with all 13 worst cases is 130 results, and a lower cap checks fewer.

## Input example

```json
{
  "startUrls": [{ "url": "https://staging.example.com/users" }],
  "widths": [320, 768],
  "worstCaseUrl": "**/api/**",
  "variants": ["No spaces", "Right to left"]
}
```

## Output example

One item per page and worst case:

```json
{
  "url": "https://staging.example.com/users",
  "variant": "No spaces",
  "widths": [320, 768],
  "faults": 1,
  "findings": [
    {
      "id": "flex",
      "width": 320,
      "path": "div.row > p.name",
      "past": 86,
      "causes": ["flex", "nowrap"],
      "message": "At 320px the page scrolls 86px sideways: div.row > p.name is 86px past the edge. A flex item that will not shrink below its content (min-width: auto). white-space: nowrap keeps it on one line."
    }
  ]
}
```

A finding that hides text has `"id": "cut"` and `hidden`, the pixels of text cut off, in place of `past`.

## FAQ

**Does it change my site?** No. It only reads pages. Worst-case data is rewritten inside the browser it runs, never on your server.

**My page needs a login.** Not supported yet. Check a public staging page, or a page that renders the same components with sample data.

**A page "never settled".** It waits until the page stops changing size and nothing is marked `aria-busy="true"`, for up to 10 seconds per width. Pages that animate or poll forever are reported as failed, not charged.

**Why check at 320 px?** It is the width WCAG 2.2's Reflow rule (1.4.10) asks pages to work at without scrolling sideways, the same as a 1280 px window zoomed to 400%.
