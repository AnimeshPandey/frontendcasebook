---
title: A headline that fits whatever you type
description: Most fit-to-width tricks change only the font size. This one stretches the letters too, picks the line breaks, and works before any script runs.
date: 2026-12-24T09:20:00+05:30
tags: [css-layout, performance-cwv, advanced-frontend]
cases: [container-queries-component, i18n-rtl-regression, font-loading-cls]
---

{% casey "tldr" %}Measure each word at three widths of a variable font, choose line breaks that make the lines close to equal, then give every line the size and letter width that make it exactly fill the box. Solve it at build time for three box shapes and store the answer in CSS custom properties, and the page needs no script to look right. It handles long words, emoji and zoom. Measuring it for this post turned up one bug: typed Arabic ran off the screen at desktop width, because the text was measured in one font and drawn in another.{% endcasey %}

A big headline looks right for the words it was designed with. Change the words and a longer name wraps one word onto a line of its own, a translation runs off the side of a phone, or a short headline leaves a gap on the right that nobody planned.

The headline on my portfolio is meant to survive that, because the whole site is about data nobody planned for. Every line fills the width of the page, on a phone and on a desktop, and there's a box under it where you can type your own words and watch it refit.

## Changing the size isn't enough

The known ways to fit text to a box all change the font size. FitText and its successors measure the text with JavaScript and scale it. Chris Coyier's [survey on CSS-Tricks](https://css-tricks.com/fitting-text-to-a-container/) covers viewport units, several libraries and SVG. [Roman Komarov's fit-to-width technique](https://kizu.dev/fit-to-width/) does it in pure CSS with container units, which is clever and needs no script at all.

Size alone works for one line. With several lines, you have two bad choices. If every line gets the same size, the short lines leave gaps. If every line gets its own size, the short lines become enormous. In an early version of my sample, a line holding only the word "I" came out at 571.7 pixels, while "frontends" got 63.5.

`text-wrap: balance` evens out the number of characters per line, so you don't get one word alone at the end. It doesn't change sizes, and [MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/text-wrap) notes that Chromium balances only blocks of six lines or fewer.

## Letters that get wider

A variable font can have a width axis: the same letters, drawn narrower or wider. In CSS you set it with `font-stretch` (now also called `font-width`). The font I use, [Anek](https://github.com/EkType/Anek), goes from 75% to 125% in its Latin letters.

That gives each line a second thing to change. A short line can get wider letters instead of a bigger size, and a long line can get narrower ones, so the sizes stay close together and every line still reaches both edges.

![My headline on a 375-pixel phone. Four lines, each filling the width. "I build frontends" is set narrow, "nobody" is set wide and a little larger](images/real-375.png)

On a phone, "I build frontends" is set at 75% width and 66.8 pixels, and "nobody" at 125% and 80.4 pixels. Without the width axis, both at 100%, "nobody" would need 105 pixels to fill the line and "I build frontends" 48: more than twice the size.

## The solver

I'll show it in a cut-down version I wrote for this post, which runs in Node with a made-up font. The real one in the page is 110 lines and does the same with a few more rules. It works in four steps.

First, it measures each piece three times. A hidden element with `font-size: 100px` holds the text, and the script reads its width at 75%, 100% and 125%. Dividing by 100 gives the width per pixel of font size.

Second, it chooses where the lines break. For one line, two lines and so on up to nine, it picks the breaks that make the lines' natural widths closest to equal. That's a small dynamic programme:

```js
function breaks(words, n, measure) {
  const mean = measure(words.join(' '))[1] / n;
  const cost = [[0, ...Array(words.length).fill(Infinity)]];
  const from = [];
  for (let line = 1; line <= n; line++) {
    cost[line] = Array(words.length + 1).fill(Infinity);
    from[line] = [];
    for (let end = line; end <= words.length; end++) {
      for (let start = line - 1; start < end; start++) {
        const c = cost[line - 1][start] + (lineWidth(words, start, end, measure, 1) - mean) ** 2;
        if (c < cost[line][end]) { cost[line][end] = c; from[line][end] = start; }
      }
    }
  }
  const cuts = [words.length];
  for (let line = n; line > 0; line--) cuts.unshift(from[line][cuts[0]]);
  return cuts.slice(1).map((end, i) => words.slice(cuts[i], end).join(' '));
}
```

Third, it finds one size that fits the height. Each line can fill the box at a range of sizes, from the size where it's set at 125% down to the size where it's set at 75%. The solver aims every line at the same target size, clamps each to its own range, and searches for the largest target that keeps the total height inside the box:

```js
function sizeAt(target, w, box) {
  return Math.min(box / w[0], Math.max(box / w[2], target));
}
```

If even the smallest sizes are too tall, it shrinks everything and counts that as a fault.

Last, it scores each line count and keeps the best. The score adds up how uneven the sizes are, how much height is left empty, any shrinking, and a small cost per extra line. Then, for each line, it works out the width between 75% and 125% that makes it exactly fill the box at its size.

The weights in the real score are tuned by hand, and the source says so. This is the sample's output for the same headline in three box shapes:

```text
box 343 x 247:
  100.0%   89.1 px  125%  I build
  100.0%   67.9 px   75%  frontends for
  100.0%   60.2 px   75%  the data nobody
  100.0%   76.9 px   80%  planned for
box 736 x 265:
  100.0%  101.1 px   88%  I build frontends
  100.0%  113.2 px  125%  for the data
  100.0%  101.1 px   81%  nobody planned for
box 1280 x 307:
  100.0%  136.2 px   75%  I build frontends for the
  100.0%  146.3 px   75%  data nobody planned for
```

The real font isn't linear across its width axis, so the page does one more pass: it sets each line, measures it, and nudges its size by up to 4% to make up the difference.

## No script on first paint

Running all this in the browser on every visit would mean a headline that jumps after the page loads, so the real headline is solved at build time.

A 55-line script opens the page's own CSS and font in Playwright, solves the headline for three shapes of box, and writes the answer into the language files as spans with custom properties. This is the first line of what the live page sends:

```html
<span style="--n:19.463;--nw:75;--m:13.825;--mw:101.3;--l:13.684;--lw:75">I build frontends </span><br class="bn bm">
```

`--n` is the size and `--nw` the width for a narrow box, `--m` and `--mw` for a medium one, `--l` and `--lw` for a wide one. Each `<br>` has a class naming the shapes it applies to. The CSS picks one shape with container queries, and sizes everything in `cqi`, a percentage of the container's width. Cut down to two of the three shapes:

```css
.fit { container: fit / inline-size; }
.big { height: 72cqi; }
.big > span { font-size: calc(var(--n) * 1cqi); font-stretch: calc(var(--nw) * 1%); }
@container fit (min-width: 768px) {
  .big { height: 24cqi; }
  .big > span { font-size: calc(var(--l) * 1cqi); font-stretch: calc(var(--lw) * 1%); }
}
```

Because every size is a share of the box, the fit holds at every width inside a shape, including widths the build never solved for. I loaded the live page with JavaScript turned off and measured every line as a share of its box:

| Window | Lines | Each line's width |
|---|---|---|
| 320 px | 4 | 99.5% to 100% |
| 375 px | 4 | 99.5% to 100% |
| 768 px | 3 | 99.8% to 100.1% |
| 1440 px | 2 | 99.9% |

The worst line was 0.9 pixels too wide, at 768.

{% casey "tip" %}If your headline is fixed text, you may not need the script in the browser at all. Run the solver once in a headless browser with your real font, write the numbers into the HTML, and ship only the CSS.{% endcasey %}

## What went wrong

Typed text is the case the build never saw, so the site's end-to-end test types eight awkward strings into the box and checks that nothing runs off the right-hand edge. I measured six awkward strings of my own on the live page at 375 and 1440 pixels. Fitting took 1.1 to 1.7 milliseconds the first time and 0.2 to 0.5 after that.

### One very long word

No line can fill the box if a single word is wider than the box at 75%. The solver splits words first at soft hyphens (`&shy;`), which is how the "Long names" bar on the page breaks a German compound at its joints:

![The page on a phone with the "Long names" bar on: the headline reads "I build frontends for Donaudampfschifffahrtselektrizitätenhauptbetriebswerk", broken at its natural joints with hyphens, every line filling the width](images/long-word-375.png)

Without soft hyphens, it cuts anything over 14 letters at punctuation such as dots and slashes, which keeps email addresses and URLs readable. If there's none, it cuts the word into equal pieces of at most 11 letters. That fits, but the hyphens fall in odd places: "Pneumonou-ltramicroscopicsil-icovolcan-oconiosis". If your users have long words, put soft hyphens in them.

### Emoji

A family emoji is several characters joined together, so splitting a word into pieces by character would cut it apart. The solver splits by grapheme with [`Intl.Segmenter`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/Segmenter), which keeps each one whole. The worst line ran 0.3 pixels over.

![The headline on a phone reading "I build frontends for people (family emoji) who (rocket) ship", four lines, each filling the width, the emoji intact](images/emoji-375.png)

### Chrome on Linux

Everything passed on my Mac and failed in CI. Chrome on Linux rounded each letter's width to a whole pixel, so lines measured at one width came out 1 to 8 pixels wider. Adding `text-rendering: geometricPrecision` to both the hidden measuring element and the headline fixed it. [MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/text-rendering) describes that value as putting geometric precision ahead of speed and legibility.

{% casey "gotcha" %}Measure with exactly what you render. The measuring element needs the same font family list, weight, letter spacing and `text-rendering` as the headline. Any difference, even in a fallback font you never see in English, shows up as a line that's too wide.{% endcasey %}

### Arabic, found while writing this

Anek has no Arabic letters, so the browser draws them with a fallback font. On a phone that worked: three lines, nothing over. At 1440 pixels I typed "أشخاص مشغولون جدا" and the second line came out 1,603 pixels wide in a 1,280-pixel box. Because the headline switches to right-to-left for Arabic, the extra 323 pixels went off the left side, and the last word disappeared.

![The headline at 1440 pixels with Arabic typed in, before the fix. The first line is right-aligned and doesn't reach the left edge; the second line runs off the left of the window, cutting off the last Arabic word](images/rtl-typed-1440-before.png)

It's the mistake the gotcha above warns about. At wide sizes the headline's font list includes a narrow fallback for Latin letters only, so Arabic falls through to the system font at full size. The measuring element used the page's normal font list, which draws Arabic in Arial scaled to 93%. At 100-pixel type, the phrase measured 653 pixels wide in the measuring element and 922 in the headline's fonts.

The site's end-to-end test typed that same phrase in a 1,280-pixel desktop window. It still passed, because it checked only the right-hand edge, which in right-to-left text is where every line starts.

The fix makes the measuring element copy the headline's own computed font list and text direction before every fit, and keys each cached measurement by font and direction as well as by text. A new test types six kinds of text (Arabic, Hebrew, Hindi, Chinese, emoji and a long email address) at four widths and checks both edges. It failed on Arabic at 1440 before the fix and passes after. On the live page, both lines now measure exactly 1,280 pixels.

![The same Arabic headline at 1440 pixels after the fix: "I build frontends for" on the first line and the Arabic words on the second, each line exactly the width of the box](images/rtl-typed-1440.png)

### Zoom

At 200% browser zoom, a 1440-pixel window behaves like a 720-pixel one, so the headline switches to the medium shape and goes from two lines to three. On screen, the letters grow from 175 and 169 pixels to between 190 and 205. That's only 8 to 17% bigger, because zoom also narrows the box the headline has to fill.

The text-size setting behaves differently. When I doubled the root font size, the body text went from 21 to 42 pixels and the headline from 175 to 188, because the headline is sized by its box, not by the font size. The box grew a little only because its maximum width is set in `rem`, so it could take more of the window. At 175 pixels that's fine, but I wouldn't size body text this way.

## When to use it

It's worth it for a few lines of large type whose words you don't control: a name, a product title, a translated headline, a user's input. It costs 110 lines of JavaScript and a font with a width axis. Without the axis you can still choose the breaks and solve the sizes, but the sizes will vary more.

It's wrong for body text, for more than about nine lines, and for anything that should grow with the reader's font-size setting.

Before you ship it, check which font draws each language you support. Anek has no Arabic, so Arabic gets no width axis, and until the fix my page measured it in a different font from the one on screen.
