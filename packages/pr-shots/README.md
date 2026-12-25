# @frontendcasebook/pr-shots

A reviewer should see what a pull request changes on screen without checking it out. That needs a Before from the base branch and an After from the PR, taken on the same page, data, size and theme, with nothing moving. This command takes both, flags any pair that came out identical, and writes the markdown for the PR description.

```text
$ npx @frontendcasebook/pr-shots capture --before http://127.0.0.1:4101/ --after http://127.0.0.1:4102/ --spec shots.json \
    --time 2026-06-01T09:00:00Z --before-cmd "node tests/serve.js 4101 '#2563eb'" --after-cmd "node tests/serve.js 4102 '#dc2626'"
     settings at 1440 px: settings-before-1440.png, settings-after-1440.png
     settings at 390 px: settings-before-390.png, settings-after-390.png
SAME spinner at 1440 px: spinner-before-1440.png, spinner-after-1440.png
SAME: both sides gave the same image. Either nothing changed there, or both URLs serve one build.

Open every PNG in shots/ before you share it. Then drop them into the pull request and run pr-shots render.
```

That is a real run on the package's two test pages. The settings page has a blue button on one side and a red one on the other. The spinner page is the same on both sides and starts its animation at a random point on each load, so only frozen captures match.

## Steps

1. Check out the base branch next to your work, for example `git worktree add ../base origin/main`, and install it.
2. Write `shots.json`, one entry per state to show:

```json
[
  { "name": "settings", "path": "/settings", "caption": "Settings page", "widths": [1440, 390], "waitFor": "main h1" },
  { "name": "settings-dark", "path": "/settings", "caption": "Settings page, dark", "theme": "dark" },
  { "name": "save-error", "path": "/settings", "caption": "Save error", "click": "button[type=submit]", "clip": "form" }
]
```

`widths` defaults to `[1440]` and `height` to 900. `waitFor` waits for a selector, `click` clicks one after that, `clip` captures one element instead of the viewport, `fullPage` captures the whole page, and `theme` sets `prefers-color-scheme`.

3. Run `pr-shots capture`. Each state is opened on both URLs in Chromium at each width, with `prefers-reduced-motion: reduce`, CSS animations and transitions stopped, the text caret hidden, and web fonts loaded. `--time 2026-06-01T09:00:00Z` fixes `Date` on both sides, so "5 minutes ago" reads the same. `--before-cmd` and `--after-cmd` start each server, wait for its URL to answer, and stop it at the end.
4. Open every PNG in `shots/` before you share it. A pair marked SAME is byte for byte identical: either nothing changed in that state, or both URLs serve the same build.
5. Drop the PNGs into the pull request's description editor. GitHub uploads them and inserts one line per image. Copy those lines into a file, then:

```bash
npx @frontendcasebook/pr-shots render --urls pasted.txt
gh pr edit --body-file shots/before-after.md
```

`render` matches each line to its file by name and puts GitHub's URL in. `shots/before-after.md` is a `## Before and after` section with a bold caption and a Before | After table per state and width. Paste it into a longer description as you like.

GitHub has no public API for PR image uploads, so step 5 is done by hand. Nothing is uploaded anywhere else.

## In code

```js
import { chromium } from 'playwright';
import { capture, markdown, render } from '@frontendcasebook/pr-shots';
const browser = await chromium.launch();
const rows = await capture(browser, { before, after, states, out: 'shots', time });
const md = markdown(rows, { intro: 'Same page and data on main and this branch.', base: 'main' });
```

## Not included

- Signing in and mocking responses. Use a test account in the app you point it at, or put a stubbing step in your app's preview mode. Say "stubbed" in the caption when a state is not real.
- Pixel diffs. Each pair is checked for identical bytes only, and a person reads the images. For pixel-level regression tests see [the visual regression case](https://frontendcasebook.com/visual-regression-percy/).

Needs Playwright with Chromium in your project (`npm i -D playwright && npx playwright install chromium`). No other dependencies; Node 20.19 or later.

## Safety and support

- It opens the addresses you give it in your own Playwright browser, starts and then stops the `--before-cmd` and `--after-cmd` commands you give it, and writes only into the `--out` folder. Nothing is uploaded: you drop the PNGs into the pull request yourself. No runtime dependencies: Playwright is a peer.
- From 0.1.1, each release is published by `.github/workflows/publish-pr-shots.yml` from a tag named `pr-shots-v<version>`, through npm trusted publishing with provenance: the npm page shows the commit and workflow it was built from, and no token is stored.
- Report a security problem privately through the [security policy](https://github.com/AnimeshPandey/frontendcasebook/security/policy). Anything else: [open an issue](https://github.com/AnimeshPandey/frontendcasebook/issues).

MIT licence.
