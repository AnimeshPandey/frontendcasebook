# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Frontend engineers** learning or brushing up on one idea, usually from a search result and often on a phone. They want the point quickly and a demo they can press.
- **People preparing for frontend interviews**, from junior to staff. They come back for reviews, timed rounds and the same case at a harder level.

## Product Purpose

The Frontend Casebook teaches frontend ideas through short cases. Each one starts with a team's problem, lets the reader break and fix it in a live demo, then explains the idea. It works when a reader can explain the idea to someone else a week later.

## Positioning

Every case has a working demo, with the broken and the fixed version side by side, and the same case can be read at three levels: junior, mid and staff.

## Operating Context

- Static pages built with Eleventy and served by GitHub Pages. Progress is stored in the reader's browser.
- An email sign-in and progress sync are built in `workers/` and switched off until the API is deployed.
- Around the cases: a reading library of links, `/book/` (frontend-design-mastery), a glossary, interview rounds, a review deck and a writing section.
- New cases go live on a schedule, once a person has confirmed them.

## Capabilities and Constraints

- Plain CSS and JavaScript modules, no framework. Chapters are readable with JavaScript off.
- Phones first: 375 and 320 px are checked before desktop.
- Every case is free to read. "Advanced" marks harder topics and locks nothing.
- `src/_data/manifest.json` is the source of truth for case counts and status.
- The teams and stories in cases are made up, and each page says so.

## Brand Commitments

- Casey, a white cat, is the guide. Casey helps and jokes a little, and never claims results or experience.
- Voice: plain, short sentences, spoken to the reader. No em dashes in site copy.
- Look A: white page, black ink, one typeface (Atkinson Hyperlegible Next), and two colours that mean Broken and Fixed. It shares anmshpndy.com's themes, not its look. DESIGN.md has the details.

## Evidence on Hand

- Case counts from the manifest, sources listed at the end of every case, real browser behaviour in the demos.
- Not available, never to be invented: reader numbers, testimonials, results from the teams in the stories.

## Product Principles

1. Show it breaking, then explain it.
2. Every claim has a source or a demo that proves it. When the research is mixed, say so.
3. One idea per case.
4. No fake scarcity, guilt about streaks or made-up counts.
5. Readers choose how much Casey they want, including none.

## Accessibility & Inclusion

WCAG 2.2 AA, checked with axe in CI. Everything works by keyboard, by touch, at 320 px, in forced colours and with reduced motion. Narration has captions, and the page never depends on sound.
