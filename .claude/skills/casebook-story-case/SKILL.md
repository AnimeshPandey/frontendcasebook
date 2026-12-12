---
name: casebook-story-case
description: Turn a live Casebook case into a story-mode case (predict, spot it, pin card, Your turn quiz) and verify it. Use when adding `story: true` to a case or writing its check questions.
---

# Story-mode case

The text page stays canonical. Story mode replays the same DOM in the player (`src/assets/js/story-mode.js`): every direct child of a chapter, or of its visible tone block, is one **beat**. You add four kinds of beat to the case source; the player and `src/assets/js/case-check.js` do the rest. Everything else about writing a case lives in `CASE-AUTHORING-GUIDE.md`.

## Steps

1. **Read the case at all three tones**, hook to takeaway, plus its entry in `src/_data/mvp-references.json`.
   Done when you can name the case's one mechanism, the misconception its hook exposes, and one fact worth pinning that the prose already states.
2. **Write the five checks and the pin** with the templates below, placed exactly:
   - `predict` as the last child of `hook`;
   - the pin card as the last child of `concept`;
   - `spot` as the last child of `story-1`;
   - a `your-turn` chapter with three `recall` checks, directly above `{# ── Chapter: References ── #}`.
   Done when every answer and every "why" is grounded in a sentence the case already says, at some tone.
3. **Add `story: true`** to the front matter on the line after `slug:`.
4. **Verify** with the recipe below. Done when every command is green and you have looked at the predict, spot and pin beats inside the player at 375 and 320 px.

## Templates

```html
<div class="case-check" data-check="predict">
  <p class="case-check__kind">Predict</p>
  <p class="case-check__q">QUESTION</p>
  <div class="case-check__options">
    <button class="case-check__opt">WRONG</button>
    <button class="case-check__opt" data-correct>RIGHT</button>
    <button class="case-check__opt">WRONG</button>
  </div>
  <p class="case-check__why">WHY</p>
</div>
```

- `spot`: `data-check="spot"`, kind `Spot it`, and a `<p class="case-check__hint">HINT</p>` between the options and the why.
- `recall`: `data-check="recall"`, kind `Question 1 of 3` (2, 3).
- Your turn chapter: `<section class="case-chapter" data-chapter="your-turn">`, `<h2>Your turn</h2>`, the three checks, `</section>`, preceded by `{# ── Chapter: Your turn ── #}`.

```html
<aside class="case-pin">
  <p class="case-check__kind">Pin this</p>
  <p class="case-pin__text">ONE FACT</p>
  <p class="case-pin__src">Source: <a href="URL" rel="noopener noreferrer">TITLE</a></p>
</aside>
```

## Writing the beats

- **Predict** asks about the hook's situation before the concept explains it, so a wrong guess is likely and useful. The why gives the mechanism in one or two sentences.
- **Spot it** puts the cause among the symptoms: code lines in a code case (`<code>` inside the option), moments or UI states in a UX case. The right answer is where it went wrong, which is often not where it showed. The hint says where to look and never names the answer. The why names the cause, then the fix.
- **Pin** is one fact a reader would write down: a number, a threshold, a rule, at most 25 words, paraphrased from the case. The link is one the case already cites in `mvp-references.json`.
- **Your turn** is retrieval: three questions answerable from memory of the case, covering the mechanism, the fix, and the follow-on concern from `fe-depth`. Answering the third marks the case complete, which puts it in the review deck.
- **Distractors** are misconceptions a reader actually holds (`this.schedule()` passes the return value; a spinner explains a wait). Three options per check, all plausible and of similar length. The right answer moves between positions across the case's five checks; `tests/unit/case-checks.test.mjs` fails when it never moves.
- **Checks sit outside tone blocks**: one question serves every level. Write it so a junior can reach it from the junior text.
- **Casey** needs nothing new: the player's `ASK` lines speak for every check, and `your-turn` needs no hint or voice entry.
- **Budget**: at the junior tone the player shows 14–16 beats (`.story__count`) for a case with one story chapter, up to 22 with `story-2`. The checks add six; the rest is the case's own prose, which story mode never rewrites.

## Verify

```bash
npm run build
node scripts/scaffold-case.mjs check <slug>
npm test
npm run test:static
```

```bash
npm run test:e2e -- e2e/casebook-checks.spec.ts e2e/casebook-story.spec.ts
```

Add the slug to `STORY` in `casebook-story.spec.ts`. CI minifies `_site` before e2e (`.github/workflows/pages.yml`); run the full `npm run test:e2e` once before the PR.

Look at the case in the player with `/<slug>/?story=1` at 375 and 320 px: no element past the right edge, the code in spot options wraps, Casey says the check's line.
