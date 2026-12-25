# @frontendcasebook/layout-lint

Layouts break on data nobody tried: a 100-character name, a token with no spaces, a 12-digit total, Arabic, emoji. `layout-lint` opens your pages at each width and reports two kinds of fault:
- each element that makes the page scroll sideways or pushes content past the edge;
- each box that hides text with `overflow: hidden` and no ellipsis.

Each report gives the cause and links the [Frontend Casebook](https://frontendcasebook.com/) case with the fix. Ask it to, and it first rewrites your API responses, or your stories' args, into worst-case data.

It needs no baseline screenshots: the rules are box geometry, so the first run is useful.

On a small page that puts the user's name in a flex row, with `--widths 320 --variants "No spaces,Right to left"`:

```
http://localhost:5173/users, worst case: No spaces
  ✗ At 320px the page scrolls 533px sideways: main > ul.users > li > span.name is 533px past the edge. A flex item that will not shrink below its content (min-width: auto). A long word, URL or token with no place to break.
    Case: https://frontendcasebook.com/flex-min-width-zero/

http://localhost:5173/users, worst case: Right to left
  No layout faults at 320 px.

1 layout fault.
```

```sh
npm i -D @frontendcasebook/layout-lint playwright
npx playwright install chromium
npx layout-lint http://localhost:5173/ http://localhost:5173/settings
npx layout-lint http://localhost:5173/users --worst-case "**/api/**"
```

## Options

- `--widths 320,375,768,1440`: the viewport widths, in px.
- `--worst-case <url-glob>`: rewrite matching JSON responses into each worst-case variant, one pass per variant.
- `--variants all|<name>,<name>`: which variants to run: Long text, No spaces, Empty, No items, One letter, Huge numbers, Negative numbers, Not Latin, with emoji, Right to left, Far dates, One item, 40 items, Nulls.
- `--json`: print the findings as JSON.

Exit codes: 0 means no faults, 1 means faults, and 2 means a page failed to load or never settled.

## In Storybook

Point it at a running or built Storybook, version 7 or later. It reads the story list from `index.json`, skips docs pages, and checks each story on its own at each width:

```sh
npx layout-lint --storybook http://localhost:6006
npx layout-lint --storybook http://localhost:6006 --stories badge,usercard --worst-case args
```

`--stories` keeps the stories whose id contains one of the words. `--worst-case args` rewrites each story's args into each variant. It sends them through Storybook's own args channel, as the Controls panel does, so emoji, Arabic and 80-character tokens reach the component unchanged. A story that throws is reported as an error with Storybook's message, not as a pass.

On a Storybook 11 sample with three stories, `--widths 320,768`, then `--stories usercard --widths 320 --worst-case args --variants "No spaces"`:

```
Badge / Status
  ✗ At 320px div#storybook-root > span hides 132px of text with overflow: hidden and no ellipsis.
    Case: https://frontendcasebook.com/flex-min-width-zero/
  ✗ At 768px div#storybook-root > span hides 132px of text with overflow: hidden and no ellipsis.
    Case: https://frontendcasebook.com/flex-min-width-zero/

Button / Primary
  No layout faults at 320, 768 px.

UserCard / Default
  No layout faults at 320, 768 px.

UserCard / Default, worst case: No spaces
  ✗ At 320px the page scrolls 606px sideways: div#storybook-root > div > span is 479px past the edge. A flex item that will not shrink below its content (min-width: auto). A long word, URL or token with no place to break.
    Case: https://frontendcasebook.com/flex-min-width-zero/
```

## In Playwright tests

```js
import { test } from '@playwright/test';
import { expectNoLayoutFaults, worstCase } from '@frontendcasebook/layout-lint';

test('the user list survives long names', async ({ page }) => {
  await worstCase(page, '**/api/users', 'Long text');
  await page.goto('/users');
  await expectNoLayoutFaults(page, { widths: [320, 768] });
});
```

- `scan(page, { widths })` returns the findings. Each has `id` (the cause), `width`, `path`, `message` and `case`.
- `settle(page)` waits until the page's size and element count stop changing and nothing is `aria-busy`. A page that never settles fails instead of being measured half drawn.
- `worstCase(page, glob, variant)` installs the response rewrite.

The same checks run in the browser at [frontendcasebook.com/tools/overflow](https://frontendcasebook.com/tools/overflow/) and the worst-case data at [/tools/fixtures](https://frontendcasebook.com/tools/fixtures/).

## Safety and support

- It opens the addresses you give it in your own Playwright browser and sends nothing anywhere. No runtime dependencies: Playwright is a peer.
- From 0.1.1, each release is published by `.github/workflows/publish-layout-lint.yml` from a tag named `layout-lint-v<version>`, through npm trusted publishing with provenance: the npm page shows the commit and workflow it was built from, and no token is stored.
- Report a security problem privately through the [security policy](https://github.com/AnimeshPandey/frontendcasebook/security/policy). Anything else: [open an issue](https://github.com/AnimeshPandey/frontendcasebook/issues).

MIT licence.
