---
name: The Frontend Casebook
description: A working notebook of frontend cases. Warm paper, brown ink, one clay accent and a cat.
colors:
  paper: "#FAF8F4"
  surface: "#F2EDE4"
  surface-deep: "#E9E2D5"
  ink: "#1C1714"
  ink-muted: "#5C4F47"
  ink-faint: "#685D57"
  clay: "#BF5A32"
  clay-ink: "#994828"
  on-clay: "#000000"
  rule: "#DDD6C9"
  rule-strong: "#CAC2B4"
  dark-paper: "#141210"
  dark-surface: "#1C1916"
  dark-surface-deep: "#252220"
  dark-ink: "#F5F0E8"
  dark-ink-muted: "#C4B8AE"
  dark-ink-faint: "#938882"
  dark-clay: "#E07A52"
  dark-rule: "#2E2926"
typography:
  display:
    fontFamily: "DM Serif Display, Georgia, serif"
    fontSize: "clamp(24px, 5vw, 40px)"
    fontWeight: 400
    lineHeight: 1.2
  headline:
    fontFamily: "DM Serif Display, Georgia, serif"
    fontSize: "clamp(18px, 3.5vw, 26px)"
    fontWeight: 400
    lineHeight: 1.3
  card-title:
    fontFamily: "DM Serif Display, Georgia, serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.35
  body:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "clamp(1rem, 0.95rem + 0.25vw, 1.125rem)"
    fontWeight: 400
    lineHeight: 1.7
  label:
    fontFamily: "JetBrains Mono, Courier New, monospace"
    fontSize: "11px"
    fontWeight: 400
    letterSpacing: "0.08em"
rounded:
  control: "7px"
  inner: "8px"
  inset: "10px"
  card: "12px"
  pill: "100px"
components:
  demo-button:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink-muted}"
    rounded: "{rounded.control}"
    padding: "10px 18px"
    height: "44px"
  demo-button-pressed:
    backgroundColor: "{colors.clay}"
    textColor: "{colors.on-clay}"
  case-card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "20px"
  badge:
    textColor: "{colors.clay-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "2px 8px"
---

# Design System: The Frontend Casebook

## Overview

**Creative North Star: "The Working Notebook"**

The Casebook reads like a good engineer's notebook: warm paper, brown ink, a serif for the title of each entry and a monospace face for labels and code. A single clay accent marks what you can press and how far you have got. Casey, the cat, supplies the character, so the page itself can stay calm.

It sits beside anmshpndy.com and shares its hairlines and restraint. The paper here is warmer and the corners are rounder.

**Key Characteristics:**
- One accent. Red, green and amber appear only inside demos, mixed with the ink colour so they hold up in every theme.
- Hairlines and tone separate things. Shadows belong to overlays and to cards on hover.
- The demo is the loudest thing on a case page.
- Phones first: 44 px controls, checked at 375 and 320 px before desktop.

## Colors

Tokens live in `src/assets/css/casebook-tokens.css` as `--casebook-*`, on top of the base theme (`public/assets/theme.css` and `public/assets/styles/foundation.css`). Use the `--casebook-*` names; never a raw hex value in a component or a demo. There are six themes: High contrast, Warm paper (the default, listed above), Charcoal (the dark values above), Sage mist, Slate studio and Dusk editorial.

- **Clay** fills pressed buttons and progress. Text on it is black, which passes contrast on both clays.
- **Clay ink** is clay made dark enough for text on paper. Use it for links and badges.
- **Ink, ink-muted, ink-faint** are body text, supporting text and labels. All three pass 4.5:1 on paper and on surface.
- `--casebook-critical`, `--casebook-ok` and `--casebook-warn` are the demo status colours. Always pair them with words.

## Typography

DM Serif Display has one weight, so size and space carry the hierarchy. Never fake a bold on it. JetBrains Mono is for labels, code and numbers in demos, at 11px and up. Inputs use 16px, because iOS zooms the page on anything smaller.

## Layout

One column for reading, with a page gutter of `clamp(16px, 4vw, 28px)` and a maximum width of 1100px (1200px from 1024px). Breakpoints: 640, 820 and 1024px. Wide content such as code and tables scrolls inside its own box; the page never scrolls sideways.

## Elevation & Depth

Flat by default. Cards lift 2px on hover (`0 4px 16px rgba(0,0,0,.10)`). Sheets, dialogs and menus use a deeper shadow.

## Shapes

Cards and demos are 12px, blocks inside them 8 to 10px, controls 7px, badges fully round. Circles belong to icon buttons and Casey's small portraits.

## Components

- **Top bar:** paper with one hairline under it, as wide as the page grid. Text fades out beneath it, never sliced. Wordmark and search are always there; from 1024px the links, Theme and Casey join them, each an icon with its word and no border. Below that they live in the menu. Reading progress fills the hairline.
- **Case card:** serif title, one mono meta line, badges. The whole card is the link. A clay bar draws across the top on hover.
- **Interactive demo:** a header, two buttons (broken and fixed) with `aria-pressed`, a status line, then the viewport. It must do what its text says, hold its height when you switch, and work at 320px.
- **Badges:** "Advanced" for harder topics, "New", and a dashed outline for scheduled cases.
- **Casey:** one line at a time, never covering the demo, always dismissible. Poses change with a cut, not a crossfade. In a case they stand on a hairline, with no box around them: a side panel from 820px, a dock at the bottom of the phone below it.
- **Casey's panel and dock:** one partial, rendered twice (`casey-coach.njk`, styled in `casebook-shell.css`). Casey's line, the player, the other ways to explain, then every chapter by its full name. The player always says what it is doing in words: "Listen", "Playing chapter 2 of 9", "Paused, chapter 2 of 9". The dock shows Casey's whole line, so its height follows the line (below 24em the line takes its own row under Casey). It opens upwards on a tap and leaves while you type.
- **Story mode:** a full-screen dialog over the same chapters. The text page stays the canonical one.

## Do's and Don'ts

### Do:
- **Do** use `--casebook-dur-quick`, `-base` and `-slow` (120, 200, 320ms) with `--casebook-ease-out`, and cut to the end state under reduced motion.
- **Do** keep a visible focus ring on everything you can press.
- **Do** test a new component in all six themes and in forced colours.

### Don't:
- **Don't** add a second accent colour.
- **Don't** replay an entrance. A chapter settles in once, the first time it's seen.
- **Don't** show status by colour alone.
- **Don't** put a number on a page unless it is sourced, measured in the demo or plainly part of a made-up story.
