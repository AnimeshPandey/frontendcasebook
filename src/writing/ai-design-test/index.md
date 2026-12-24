---
title: My own site failed the AI-design test
description: I ran an AI-design scanner on my portfolio and it failed 11 of 12 checks. What each tell was, what changed, and the three I kept on purpose.
date: 2026-12-24T09:10:00+05:30
tags: [css-layout, psychology-perception, accessibility]
cases: [font-loading-cls, container-queries-component, color-contrast-not-alone]
---

{% casey "tldr" %}My portfolio failed 11 of the 12 checks in my own scan, and 4 of the 14 in Adrian Krebs' checker. The fix was to take the one idea the page already had, a table you could break, and let it run the whole page. It now fails 3 of 12, all three on purpose.{% endcasey %}

You can usually spot a page that an AI assistant built with no direction. Cream background, a big serif headline with one phrase in italic, small grey labels in spaced capitals, three numbers in a row. Most of us can point at one, and few of us check our own.

On 17 December I checked mine. My portfolio at anmshpndy.com went over the limit on 11 of 12 checks, at a phone width and at a desktop width. I build most things with an AI coding assistant, and it showed. The scanner is at the end of this post if you want to run it on your own page.

## What counts as a tell

A tell is a choice your page shares with everything else the same tools produce. One tell is fine when somebody chose it. Ten at once, with no reason behind any of them, add up to the default look.

The lists come from people who looked at a lot of pages. [Adrian Krebs](https://www.adriankrebs.ch/blog/design-slop/) scored 1,590 Show HN submissions against 16 patterns, 14 of which his checker tests in code: 22% had four or more of his patterns, and another 32% had two or three. [birep's list](https://gist.github.com/birep/bb865b2799d3f86d55fde62d7911afbb) is one developer's catalogue, from monospace labels to fake live badges. The most direct source is Anthropic's own [frontend-design skill](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/frontend-design), which says that "AI-generated design right now clusters around some traits" and lists five whole looks for the model to steer away from.

The first look on that list is a warm cream page, a high-contrast serif headline and a terracotta accent. My old page used `#F7F7F5` for the background, a serif called Newsreader for the headline, and `#D9481F` for the accent. Its dark theme used `#111111`, and the same list names tinted near-black in place of black as a tell too.

## The score

I keep a 92-line Playwright script that loads a page at 375 and 1440 pixels wide and counts twelve things. Each has a limit. Most limits are zero, because a tell is only acceptable when someone can say why it's there.

To get the old numbers, I rebuilt the site from the last commit before the redesign and scanned it locally. They match what I recorded on the live site on 17 December, to within one label. The new numbers come from the live site today.

| Check | Limit | Before | After |
|---|---|---|---|
| Font families | 2 | 3 | 3 |
| Labels in spaced capitals | 0 | 14 | 0 |
| Monospace labels outside code | 0 | 78 | 0 |
| Headlines with one phrase styled differently | 0 | 2 | 0 |
| Small labels above headings | 0 | 4 | 0 |
| Numbered labels on sections | 0 | 4 | 0 |
| Bordered cards | 3 | 8 | 0 |
| Cards inside cards | 0 | 1 | 0 |
| Middle dots between facts | 0 | 4 | 0 |
| Arrows after link text | 0 | 0 | 0 |
| Elements with a gradient | 0 | 19 | 28 |
| Words on the busiest screen | 80 | 122 | 126 |
| Over the limit | | 11 of 12 | 3 of 12 |

These are the phone numbers. At 1440 pixels the result was the same, 11 of 12 before and 3 of 12 after, with more cards (15) and more words on the busiest screen (166 before, 130 after).

Krebs' checker found four of its patterns on the old page: a headline in two styles, gradients, a banner of numbers and an accordion of questions. On the live page on 24 December it found two, gradients and the accordion.

I also ran Impeccable's detector on the live page that day. In its group of AI-style patterns it raised one warning at desktop width, a full-sentence headline at display size (128 pixels, 49 characters), and none at a phone width. Filling the width with that headline is the idea of the page, so the warning stays. Its quality warnings at desktop width were the footer line, which runs to 105 characters, a clip path with 12 corners, and a white label on a white colour swatch. That last one is a misread. The label uses a difference blend over a swatch that's half white and half black, so it draws black on the white half, and the detector compares only the text colour with the background colour.

## What the old page looked like

![The old home page at 1440 pixels: a serif headline with "the data nobody planned for" in terracotta italic, a sample customer table on a grid background, chips to break it, and a row of monospace readouts](images/portfolio-before-1440.png)

The headline read "I build frontends for *the data nobody planned for*." Those last five words were in italic and in the accent colour. Four of the seven lists I read name that tell, Anthropic's among them, and Krebs' checker calls it a "hero font mix".

Above each section sat a small numbered label: "01 · Work", "02 · Writing", "03 · About", "04 · Contact". The sections weren't steps, so the numbers said nothing, and nobody had chosen the middle dots either.

The sample table on the right had a label reading "SAMPLE DATA" in spaced monospace capitals, and a footer of live speed readouts in the same face. The scan counted 78 monospace labels on a phone. Monospace suits code and figures that need to line up. On this page it was there to look technical.

Under the hero, three numbers sat in a row with a short label under each. Krebs calls that a stat banner.

{% casey "gotcha" %}A scan counts; it can't tell you why something is there. My page had 19 gradients before and has 28 now, and the new ones are deliberate. Read every hit before you act on it, or you may remove the one choice that made the page yours.{% endcasey %}

## Two tests no script can run

Two more tests need a person, because they're about the whole page.

**Swap the name.** Put someone else's name at the top. Whatever still makes sense isn't about you. On the old page everything survived the swap except the sample table: the headline style, the labels, the cards and the number banner would suit anyone's portfolio.

**Say the idea.** Finish the sentence "this is the site where you can ___". If nothing comes, the page has no idea yet, and fixing tells will only make a cleaner version of the default.

The old page did have an idea, in that table. You could press "Long names", "Arabic", "10,000 rows" or "Empty" and watch it cope with data nobody planned for, which is what the headline claimed I do. None of the other portfolios I looked at had anything like it. But the idea stopped at the hero, and below it the page went back to cards, labels and a banner of numbers.

## What changed

The new page makes the whole page the thing you break.

![The new home page at 1440 pixels: a black headline in one condensed typeface filling the full width on two lines, a short introduction, a box to type your own headline, and eight coloured bars along the bottom of the window](images/portfolio-after-1440.png)

Eight coloured bars sit along the bottom of every screen, like a television test card. Seven of them swap the real content of the whole page for awkward data: long names, missing values, Arabic, huge numbers, 10,000 rows, a slow network, nothing at all. The eighth puts the real data back. A switch turns my layout fixes off, so you can see what each one was doing.

The rest followed from that:

- Three typefaces became one, Anek, a variable font whose letters can get wider or narrower. The headline now fills its line whatever words are in it, including what you type into the box under it. That took its own solver, which I'll write up separately. Code and keyboard keys, such as "npm test", still use the system's monospace font.
- The numbered labels, the spaced capitals and the monospace readouts went. Each heading says what its section is, so it doesn't need a label above it.
- The scan finds no cards. Results are rows you open one at a time, and the bars are the only blocks of colour.
- The colours are black on white, plus the eight bars. The terracotta went with the serif.

![The new home page on a 375-pixel phone: the headline on four lines, each line set wider or narrower so it fills the width, with the coloured bars turned on their side along the bottom](images/portfolio-after-375.png)

{% casey "staff" %}Fix in this order: spacing, colour, icons, words, type, layout, details, pictures, motion. Finish each one across the whole page before you start the next. Words come before type because the length of a headline decides how big it can be.{% endcasey %}

## The three I kept

A tell you keep needs a reason that fits in one sentence, and "it looks good" doesn't count.

### Gradients, 28 of them

Every one is a row of countable marks: one stripe per unit in a before-and-after result, plus the eight bars that carry on past the edge of the screen. None is a wash of colour behind content. The scan can't tell a stripe from a wash, so it counts them all.

### A third font family

The scan counts three families against a limit of two: Anek, the monospace font for code, and the system's Devanagari font. The Devanagari font draws one word, "हिन्दी" in the language picker. Loading Anek's Devanagari file for that one word would add 105 KB to every visit in English. On the Hindi pages Anek loads and the system font isn't used.

### Words on the busiest screen

The scan's last check counts the words on the busiest 900-pixel screen, with a limit of 80. The old page had 122 on a phone.

This one I didn't choose at first. On 18 December, the redesign's branch had 140 words on its busiest phone screen and 188 on desktop. I kept adding to the page, and by the morning of 24 December it was 159 and 232. On a phone, 7 of the page's 13 sections went over 80 on their own, and 8 of 13 in Spanish and Hindi.

So I shortened the copy in every section, in all three languages, and kept every article, project, skill and link. The busiest phone screen went from 159 words to 126, from 148 to 117 in Spanish and from 178 to 125 in Hindi. On desktop it's 130. That's still over the limit, and I'm keeping it: what's left over 80 is the items themselves, and getting under 80 would mean dropping some.

## One I didn't have a good reason for

### An accordion of questions

I kept the accordion on 18 December because I thought Krebs' checker was counting the folds that open one result, project or job. It isn't. It counts three or more `<details>` elements in the bottom half of a page, because there they're usually a list of questions nobody asked. The project folds sit higher up. The four it counted are a fold for writing in progress and three questions under "Say hello", starting with "How do I reach you?". Those three are exactly the pattern he means.

## What a checker can't tell you

I also ran the scan on my other site, the [Frontend Casebook](https://frontendcasebook.com/). It went from 7 and 8 over the limit on 17 December to 3 and 3 today. One of the three counts two headings that set their numbers in a different style, such as "235 cases", a smaller form of the tell my portfolio headline had.

![The Frontend Casebook home page at 1440 pixels: a live React demo inside a frame of red and white hazard stripes on the left, and the headline "Break a real frontend bug. Then fix it." on the right](images/casebook-after-1440.png)

A low score isn't the goal. A page with no tells and no idea is still forgettable. On 17 December I scanned four personal sites I admire, with an earlier version of the script, and they scored 0, 1, 2 and 4.

The counts are crude. To the scan, a gradient is a gradient, and a monospace label inside a demo of a terminal is one more monospace label. Each hit needs a person to say keep, change, or wrong.

The lists also date quickly. My old page's way out of Inter was a serif with an italic phrase, and that's now one of the tells. I plan to check the sources again every few months.

And nobody has shown that any of this gets you hired. I looked for a study linking a portfolio's design to interviews and found none. I changed mine because I want it to show how I work.

## Run it on your own page

The scanner is [one file, `scan.mjs`](https://frontendcasebook.com/writing/ai-design-test/scan.mjs), with no dependencies apart from Playwright. Put it in any folder that has Playwright installed and give it a URL:

```bash
node scan.mjs https://your-site.example
```

It prints each check at both widths, marks the ones over the limit with `!`, and lists what it found, such as the text of an accented headline or the labels above headings. A line from my old page looked like this:

```text
  ! labelsAboveHeadings: 4 (01 · Work | 02 · Writing | 03 · About | 04 · Contact)  [limit 0]
```

Then give each hit one verdict:

1. Keep: it belongs to your subject, or you chose it. Write the reason in one sentence.
2. Change: nobody chose it.
3. Wrong: the scan misread the page. Note how.

Then swap the name, and try to finish "this is the site where you can ___". If you can't, start there, because removing tells won't give the page an idea. And if you run it, I'd like to see your before and after.
