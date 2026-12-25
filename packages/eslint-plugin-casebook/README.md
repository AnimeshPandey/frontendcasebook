# @frontendcasebook/eslint-plugin

ESLint and Stylelint rules for faults that [The Frontend Casebook](https://frontendcasebook.com/) documents. Each rule reports the broken code its case shows, accepts the fix and the exceptions that case allows, and ends its message with a link to the case.

On this component:

```jsx
import { useEffect, useState } from 'react';

export function Results({ query }) {
  const [items, setItems] = useState([]);
  useEffect(() => {
    fetch(`/api/search?q=${query}`).then((r) => r.json()).then(setItems);
  }, [query]);
  return <ul>{items.map((item, i) => <li key={i}>{item.name}</li>)}</ul>;
}
```

`npx casebook-lint src` prints:

```text
src/Results.jsx:6:5 This effect fetches but returns no cleanup, so a slow response for old props can land after a newer one, or after unmount. Pass an AbortController signal to fetch and return () => controller.abort(). See https://frontendcasebook.com/fetch-race-abort/ (@frontendcasebook/fetch-in-effect-needs-cleanup)
src/Results.jsx:8:42 An index key ties each item's state to its position, so deleting or sorting moves state to the wrong row. Use a stable id from the data. See https://frontendcasebook.com/key-prop-identity/ (@frontendcasebook/no-index-key)
2 faults in 1 file.
```

```sh
npm install --save-dev @frontendcasebook/eslint-plugin
```

It needs Node 20.19 or later, ESLint 9 or later for the ESLint rules, and Stylelint 16 or later for the Stylelint rules.

## Command line

`casebook-lint` runs every rule with your project's own ESLint and Stylelint, with no config file:

```sh
npx casebook-lint src
```

It checks `.js`, `.mjs`, `.cjs`, `.jsx` and `.css` files in the paths you give (the current folder by default) and skips `node_modules`. Each finding prints as `file:line:column message (rule)`, the message ends with its case link, and it exits with 1 when it finds any. TypeScript files need your own ESLint config, below.

## On pull requests

On GitHub Actions, `casebook-lint` writes each finding as an annotation, which the pull request shows on the changed line. Add a workflow such as:

```yaml
# .github/workflows/casebook.yml
name: Casebook
on: pull_request
jobs:
  casebook:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: npm ci
      - run: npx casebook-lint src
```

It needs `@frontendcasebook/eslint-plugin`, `eslint` and `stylelint` in your dev dependencies. Pass `--format text` for plain lines instead.

## ESLint

```js
// eslint.config.js
import casebook from '@frontendcasebook/eslint-plugin';

export default [
  { files: ['**/*.jsx'], languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } } },
  casebook.configs.recommended,
];
```

The first entry lets ESLint's default parser read JSX, which the React rules need; with TypeScript, use your own parser setup instead. `recommended` turns every rule on as a warning. To pick rules, register the plugin and name them:

```js
export default [
  {
    plugins: { '@frontendcasebook': casebook },
    rules: { '@frontendcasebook/fetch-in-effect-needs-cleanup': 'error' },
  },
];
```

| Rule | Reports | Accepts | Case |
|---|---|---|---|
| `no-token-in-local-storage` | `localStorage.setItem()` or assignment with a key containing `token`, `jwt` or `bearer` | other keys, and keys it cannot read; a PKCE verifier in `sessionStorage` | [SPA OAuth: PKCE, Silent Refresh, and Tab Sync](https://frontendcasebook.com/oauth-pkce-spa-session/) |
| `fetch-in-effect-needs-cleanup` | `fetch()` inside a `useEffect` or `useLayoutEffect` callback that returns no cleanup | an effect that returns a cleanup (abort, or an `ignore` flag); `POST`, `PUT`, `PATCH` and `DELETE` requests, which should not be cancelled | [Ghost Updates and Race Conditions](https://frontendcasebook.com/fetch-race-abort/) |
| `img-needs-dimensions` | a JSX `<img>` without both `width` and `height` | an inline `style` with `aspectRatio`; elements with spread props | [aspect-ratio for Media Layout](https://frontendcasebook.com/aspect-ratio-media/) |
| `no-index-key` | a `key` made only from the `.map()` index; `key={Math.random()}`, `Date.now()` or `crypto.randomUUID()` | ids from the data, including `` `${item.id}-${index}` ``; keys outside `.map()`, such as `key={userId}` to reset a component | [Keys Are Identity, Not Index](https://frontendcasebook.com/key-prop-identity/) |
| `message-listener-checks-origin` | a `window` `message` listener that never reads `event.origin` or `event.source`; `origin.includes()`, `endsWith()`, `startsWith()`, `indexOf()`, `match()` or `search()` | any listener that compares `origin` or checks `source`; listeners on ports and workers | [postMessage: Always Check origin](https://frontendcasebook.com/postmessage-origin-check/) |
| `no-html-from-data` | `innerHTML`, `outerHTML`, `insertAdjacentHTML()`, `document.write()` and `dangerouslySetInnerHTML` given a value it cannot prove safe | static strings, and values built only from static strings and calls to `esc`, `escape`, `escapeHtml`, `escapeHTML`, `htmlEscape`, `encodeHTML` or `sanitize` (such as `DOMPurify.sanitize()`) | [innerHTML and the XSS Trap](https://frontendcasebook.com/xss-innerhtml-trap/) |
| `passive-touch-listener` | `touchstart`, `touchmove`, `wheel` or `mousewheel` listeners with no `passive` option | listeners on `window`, `document`, `document.body` and `document.documentElement`, which are passive by default; an explicit `{ passive: false }`; options it cannot read | [passive: true and Scroll Jank](https://frontendcasebook.com/passive-scroll-listener/) |
| `context-value-memo` | a context provider whose `value` is an object, array or function written inline, or held in a variable declared that way in the component | values from `useMemo` or `useCallback`, module constants, and other props named `value` | [Context Without a Re-render Storm](https://frontendcasebook.com/context-rerender-storm/) |

## Stylelint

```js
// stylelint.config.js
import { recommended } from '@frontendcasebook/eslint-plugin/stylelint';

export default recommended;
```

Or register the plugins and name the rules:

```js
import plugins from '@frontendcasebook/eslint-plugin/stylelint';

export default {
  plugins,
  rules: { '@frontendcasebook/no-100vh': true },
};
```

| Rule | Reports | Accepts | Case |
|---|---|---|---|
| `@frontendcasebook/outline-none-needs-focus-visible` | `outline: none`, `outline: 0` or `outline-style: none` in any rule, `* { outline: none }` included | the same inside `:focus:not(:focus-visible)` | [:focus-visible vs outline: none](https://frontendcasebook.com/focus-visible-not-outline-none/) |
| `@frontendcasebook/no-100vh` | `100vh` in a height, min-height, max-height or block-size | `100vh` followed in the same rule by the same property in `dvh`, `svh` or `lvh` | [100vh on Mobile (Address Bar)](https://frontendcasebook.com/viewport-units-mobile/) |
| `@frontendcasebook/no-100vw` | `100vw` in a width, min-width or inline-size | `100%`, `auto`, and `100vw` in a max-width | [The One Pixel That Broke the Layout](https://frontendcasebook.com/horizontal-scroll-one-pixel/) |
| `@frontendcasebook/content-visibility-needs-intrinsic-size` | `content-visibility: auto` with no `contain-intrinsic-size`, `-height` or `-block-size` in the same rule | `content-visibility: hidden` | [content-visibility for Long Pages](https://frontendcasebook.com/content-visibility-sections/) |
| `@frontendcasebook/no-layout-animation` | transitions of `left`, `right`, `top`, `bottom`, `inset`, `width`, `height`, `margin` or `padding`, and keyframes that set them | `transform`, `opacity`, colours, shadows and `all` | [transform/opacity vs layout properties](https://frontendcasebook.com/css-transition-gpu/) |
| `@frontendcasebook/will-change-from-script` | `will-change` other than `auto` in a stylesheet | `will-change: auto` | [will-change: Use Sparingly](https://frontendcasebook.com/will-change-sparingly/) |

## When a rule is wrong for one line

Each case names situations where the reported code is right:
- an accordion that has to push content down animates its height;
- a list that never reorders can use its index as a key;
- a map that zooms on the wheel needs `{ passive: false }`.

Turn the rule off for that line and say why, as the key prop case asks:

```js
// eslint-disable-next-line @frontendcasebook/no-index-key -- static list, never reordered
```

```css
/* stylelint-disable-next-line @frontendcasebook/no-layout-animation -- the accordion has to push content down */
```

`no-html-from-data` is the noisiest rule by design: the innerHTML case asks for a review of every value that reaches an HTML sink. On this site's own scripts it reports 592 places in 252 files, 242 of them demo files that build their markup from internal state.

## Limits

- The ESLint rules read the code as written. A value passed through a variable or another module is not followed. For example, `no-html-from-data` cannot tell that a variable holds escaped text, and `no-index-key` only sees keys written inside the `.map()` callback.
- The tests parse JavaScript and JSX with ESLint's default parser. The rules use only standard ESTree nodes, but they have not been tested with `typescript-eslint`'s parser.
- The Stylelint rules read one stylesheet at a time, so a `:focus-visible` style in another file does not count.
- `no-index-key` and `context-value-memo` overlap `eslint-plugin-react`'s `react/no-array-index-key` and `react/jsx-no-constructed-context-values`. If you use both plugins, turn one of each pair off.

## Tests

```sh
npm test
```

The tests run ESLint's `RuleTester` and Stylelint's `lint()` on the code each case shows: its broken code must be reported, and its fix and allowed exceptions must not be. A third test checks that every rule links a case that is live in `src/_data/manifest.json`.

## Releases

A tag named `eslint-plugin-v<version>`, matching `version` in `package.json`, runs `.github/workflows/publish-eslint-plugin.yml`, which publishes to npm through trusted publishing, with no stored token.

## Safety and support

- It reads only the files ESLint or Stylelint hand it and sends nothing anywhere. No runtime dependencies: ESLint and Stylelint are peers your project already has.
- From 0.1.1, each release is published by `.github/workflows/publish-eslint-plugin.yml` from a tag named `eslint-plugin-v<version>`, through npm trusted publishing with provenance: the npm page shows the commit and workflow it was built from, and no token is stored.
- Report a security problem privately through the [security policy](https://github.com/AnimeshPandey/frontendcasebook/security/policy). Anything else: [open an issue](https://github.com/AnimeshPandey/frontendcasebook/issues).

## Licence

MIT, see [LICENSE](LICENSE). The rest of the Frontend Casebook repository has its own terms.
