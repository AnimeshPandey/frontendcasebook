# @frontendcasebook/truncated

A label cut off with an ellipsis or a line clamp should show its full text on hover and on keyboard focus. A label that fits should show nothing: a tooltip that repeats visible text is noise, and on focus it covers the next control. This package answers the two questions that gets wrong:

- **Is it clipped right now?** `isClipped(el)` is true when the text overflows its box by width or by line clamp, including overflow under half a pixel. `scrollWidth > clientWidth` alone misses that, because both round to whole pixels, while the browser still draws the ellipsis.
- **Should focus open it?** `opensOnFocus(el)` is true for keyboard focus and false for a click, or for focus moved by script after a click (a menu closing and returning focus, for example). It is `:focus-visible`, which tracks how the person last interacted.

No dependencies; 1.2 kB of source (0.6 kB gzipped), plus 0.3 kB for the React hook. Tested in Chromium, Firefox and WebKit.

## Use

```sh
npm i @frontendcasebook/truncated
```

```js
import { isClipped, watchClipped, opensOnFocus } from '@frontendcasebook/truncated';

const stop = watchClipped(label, (clipped) => {
  label.toggleAttribute('data-clipped', clipped);
});
label.addEventListener('focus', () => { if (label.dataset.clipped !== undefined && opensOnFocus(label)) showTooltip(label); });
// later: stop()
```

`watchClipped` calls back once at the start and again whenever the answer changes: on resize (a ResizeObserver on the element), on text changes, and when web fonts finish loading.

## React

```jsx
import { useState } from 'react';
import { useIsClipped } from '@frontendcasebook/truncated/react';
import { opensOnFocus } from '@frontendcasebook/truncated';

function Name({ text }) {
  const [ref, clipped] = useIsClipped();
  const [open, setOpen] = useState(false);
  return (
    <Tooltip content={text} open={clipped && open}>
      <span ref={ref} className="truncate" tabIndex={clipped ? 0 : undefined}
        onPointerEnter={() => setOpen(true)} onPointerLeave={() => setOpen(false)}
        onFocus={(e) => setOpen(opensOnFocus(e.currentTarget))} onBlur={() => setOpen(false)}>
        {text}
      </span>
    </Tooltip>
  );
}
```

`useIsClipped()` returns a callback ref and a boolean. It watches whichever element the ref is on, so it follows conditional rendering, and it stops watching on unmount. Any tooltip component works: pass it `open`.

## The box has to be clippable

`text-overflow: ellipsis` needs a block or inline-block box with `overflow: hidden` and `white-space: nowrap`, and a flex child also needs `min-width: 0` or it grows instead of clipping. See [the flex min-width case](https://frontendcasebook.com/flex-min-width-zero/). Why focus styles follow `:focus-visible`: [focus-visible, not outline: none](https://frontendcasebook.com/focus-visible-not-outline-none/).

Under jsdom, which has no layout, `isClipped` is false unless your test sets `scrollWidth` and `clientWidth`.

## Safety and support

- It runs in your page and sends nothing anywhere. No runtime dependencies: React is an optional peer, needed only for `useIsClipped`.
- From 0.1.1, each release is published by `.github/workflows/publish-truncated.yml` from a tag named `truncated-v<version>`, through npm trusted publishing with provenance: the npm page shows the commit and workflow it was built from, and no token is stored.
- Report a security problem privately through the [security policy](https://github.com/AnimeshPandey/frontendcasebook/security/policy). Anything else: [open an issue](https://github.com/AnimeshPandey/frontendcasebook/issues).

MIT licence.
