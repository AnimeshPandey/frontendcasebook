---
name: The Frontend Casebook
description: A bench for breaking real frontend bugs. White page, black ink, and two colours that mean Broken and Fixed.
colors:
  bg: "#FFFFFF"
  surface-2: "#F2F2F2"
  ink: "#000000"
  ink-2: "#474747"
  ink-3: "#5C5C5C"
  border: "#D6D6D6"
  border-2: "#8A8A8A"
  broken: "#B8390E"
  fixed: "#1F4FCC"
  on-state: "#FFFFFF"
  dark-bg: "#000000"
  dark-surface-2: "#1C1C1C"
  dark-ink: "#FFFFFF"
  dark-ink-2: "#C9C9C9"
  dark-ink-3: "#A6A6A6"
  dark-broken: "#FF8F66"
  dark-fixed: "#95B0FF"
  dark-on-state: "#000000"
typography:
  display:
    fontFamily: "Atkinson Hyperlegible Next, Atkinson Fallback, system-ui, sans-serif"
    fontSize: "clamp(1.75rem, 1.2rem + 2.4vw, 3rem)"
    fontWeight: 800
    lineHeight: 1.08
    letterSpacing: "-0.01em"
  home-display:
    fontFamily: "Atkinson Hyperlegible Next, Atkinson Fallback, system-ui, sans-serif"
    fontSize: "min(clamp(2rem, 1.4rem + 3vw, 3.5rem), 12vw)"
    fontWeight: 800
    lineHeight: 1.05
  headline:
    fontFamily: "Atkinson Hyperlegible Next, Atkinson Fallback, system-ui, sans-serif"
    fontSize: "clamp(1.375rem, 1.1rem + 1vw, 1.875rem)"
    fontWeight: 800
    lineHeight: 1.15
  body:
    fontFamily: "Atkinson Hyperlegible Next, Atkinson Fallback, system-ui, sans-serif"
    fontSize: "1.0625rem (1.125rem from 40em)"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "Atkinson Hyperlegible Next, Atkinson Fallback, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 700
  code:
    fontFamily: "JetBrains Mono, ui-monospace, Menlo, monospace"
rounded:
  control: "10px"
  demo-body: "6px"
  demo-frame: "0 on phones, 14px from 40em"
  figure: "0"
components:
  demo-bench:
    backgroundColor: "hatched {colors.broken} on Broken, {colors.fixed} on Fixed, {colors.ink} otherwise"
    padding: "8px (12px from 40em)"
  state-button:
    height: "48px"
    textColor: "{colors.on-state} when pressed"
    backgroundColor: "{colors.broken} or {colors.fixed} when pressed, {colors.bg} otherwise"
  ink-button:
    height: "44px"
    border: "2px solid {colors.ink}"
    rounded: "{rounded.control}"
  theme-card:
    border: "2px solid the page ink"
    height: "3.5rem swatch, name under it"
---

# Design System: The Frontend Casebook

## Overview

**Creative North Star: "The Bench"**

Every page puts a real bug in your hands before it explains anything. The interface is the picture: a live demo in a frame that is hatched red while it is broken and solid blue once fixed, on a plain white page in black ink. Everything around the demo stays quiet so the two states read at a glance.

It shares anmshpndy.com's habit of letting the work be the page, but not its look: the portfolio is the thing you break, the Casebook is the bench you break things on.

**Key characteristics:**
- Two colours carry meaning, Broken and Fixed, and both always come with words ("Broken", "Fixed", ✗, ✓).
- One typeface, Atkinson Hyperlegible Next, from 400 to 800. Code uses JetBrains Mono, inside code and demos only.
- Phones first: 375 and 320 px are checked before 1440. Controls are at least 44 px, demo buttons 48 px.
- The demo is the loudest thing on a case, a chapter and the home page.

## Colors

Every colour is a token in `tokens/tokens.json`, one group per theme. The build writes them to `src/assets/css/generated/tokens.css` on `[data-look="a"][data-theme="…"]`, and they reach components as `--casebook-*`. The `/accessibility/` table and the contrast test read the same file. A static test rejects a raw colour in any stylesheet; demos follow in Phase 4.

- **Themes:** Auto (follows the system's light, dark and more-contrast settings), Light, Dark, Pocket (green handheld screen), Blueprint (white on blueprint blue), Thermal (yellow on deep violet) and High contrast. Each sets its own `--broken`, `--fixed` and `--on-state`, so the demo states hold at least 4.5:1 for text in every theme.
- **Status colours** `--casebook-critical`, `--casebook-ok` and `--casebook-warn` are mixed from red, green and amber with the ink. Pocket and Blueprint set their own, because the mix fails on their saturated backgrounds.
- **Ink, ink-2, ink-3** are text, supporting text and quiet labels. All pass 4.5:1 on the page and on surface-2.

## Typography

Atkinson Hyperlegible Next is self-hosted (latin and latin-ext, normal and italic), preloaded, with a metric-matched Arial fallback so the swap barely moves text. Headings are 800 with `text-wrap: balance`. Labels are sentence case at 700, never all caps or tracked out. Inputs use 16 px, because iOS zooms the page on anything smaller.

## Layout

One reading column (68ch for prose), page gutter 16 px on phones. The demo runs edge to edge on phones and becomes a framed box from 40em. The home page puts the bench beside the title from 960 px. The full case list lives at `/cases/`, not on the home. Wide content (code, tables) scrolls inside its own focusable box; the page never scrolls sideways, at any width or at 200% text.

Each demo keeps its measured height (`src/_data/demoHeights.json`, refreshed with `node scripts/measure-demo-heights.mjs`) before and after its script runs, so nothing below it moves.

## Elevation & Depth

Flat. Separation comes from 2 px ink borders and rules, not shadows.

One exception, glass, on floating layers and the home tiles only: the top bar, Casey's dock and panel, the phone menu, the theme menu and the filter sheet are the theme's page colour at 80% (88% in Pocket and Blueprint) over an 18 px blur, so content shows through as it scrolls under them. The home's track tiles and kinds pills get a see-through `surface-2` fill and a faint ink rim along the top. Cases, demos and code stay flat. Glass turns solid in High contrast, with reduced transparency, more contrast or forced colours, and where `backdrop-filter` is unsupported. At those strengths supporting text keeps 4.5:1 even over solid black or white content.

## Shapes

Controls and cards 10 px. The demo body 6 px inside its frame. Figures, badges and case numbers have square corners. No pills.

## Components

- **Demo bench:** Broken and Fixed buttons in one ink-outlined strip (pressed: filled with the state colour), then the demo. The frame is hatched red on Broken, solid blue on Fixed, plain ink for demos without the switch. Starts on Broken.
- **Home bench:** the title, a random demo from 6 curated cases (none whose demo starts as an empty band), "This bug is case N, Title" beside the title from 960 px, and "Show me another bug".
- **Bring your bug:** a search box that sends to `/search/?q=`, then "Seen one of these?": a ruled console on `surface-2`, two columns from 48em, twelve symptoms from different tracks shuffled before paint. An exact error message is mono with a `--broken` ✕ and names its source in `symptoms.json`; a plain symptom is bold text with ›. The case title sits under each in `ink-2`.
- **Counts and tracks:** every kind of content as an outlined count that links to it, then the tracks as a two-up wall (three from 40em, six from 64em) of name plus case count, each opening `/cases/?track=`.
- **Checked:** the three latest fact-checks with their date, linking to `/checked/`, which lists what each check changed (`src/_data/checks.json`).
- **Chapter:** "Try it" with the first related case's demo, a ruled "What the demo proves" line, figures under an ink rule with bars that grow once when reached, then "Check yourself" quiz cards.
- **Demo numbers** (`/book/numbers/`): one ruled section per part, each chapter's headline figure as a line under its link, always led by "In the book's model:" in `ink-muted` so no figure reads as a field benchmark when quoted.
- **Theme menu:** preview cards (an "Aa" swatch over a Broken and Fixed strip) in a grid, Auto first. In the phone menu the cards open in place under Theme. Picking one floods the page from the card with a view transition.
- **Casey:** one line at a time, never covering the demo; the phone dock waits until the demo has scrolled away. In the side panel, Listen and Whole case are one paired control; Explain differently and Casey's suggestions are full-width rows with an icon, 44 px tall, no border until hovered.

## Do's and Don'ts

### Do:
- **Do** pair every state colour with a word or a mark.
- **Do** check new work at 375 and 320 px first, at 200% text, in all seven theme choices and in forced colours.
- **Do** cut motion to the end state under reduced motion, from the system setting or the Casebook's own switch.
- **Do** re-measure demo heights when a demo's layout changes.

### Don't:
- **Don't** add a colour that means nothing. Red and blue are Broken and Fixed, nothing else.
- **Don't** use monospace for labels or numbers outside code and demos.
- **Don't** add entrances. Chapter bars grow once when reached; pages, chapters and cards are there from the start.
- **Don't** put a number on a page unless it is sourced, measured in the demo or plainly part of a made-up story.
