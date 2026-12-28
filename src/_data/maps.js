// One-screen overviews at /maps/<slug>/. Each row is [what to do, what goes wrong without it, unit].
// A unit is a case slug, or 'guide:<slug>' for a frontend guide. The build fails if one is missing.
const fs = require('fs');
const path = require('path');
const manifest = require('./manifest.json');

const live = new Set(manifest.cases.filter((c) => c.status === 'live').map((c) => c.slug));

const url = (unit) => {
  if (unit.startsWith('guide:')) {
    const slug = unit.slice(6);
    if (!fs.existsSync(path.join(__dirname, '../guides/frontend', `${slug}.md`))) throw new Error(`maps: no guide ${slug}`);
    return `/guides/frontend/${slug}/`;
  }
  if (!live.has(unit)) throw new Error(`maps: ${unit} is not a live case`);
  return `/${unit}/`;
};

const maps = [{
  slug: 'speed',
  title: 'Page speed on one screen',
  description: 'What makes a web page fast, grouped by where the time goes. Every line opens a case or guide where you can see the fault.',
  groups: [
    ['Find the slow part first', [
      ['Decide with field data', 'A page scored 98 in the lab and was still flagged for real visitors.', 'rum-vs-lab'],
      ['Name the script in a slow frame', 'A long task entry gives a duration, not which code ran.', 'long-task-names-no-script'],
      ['Find the import that grew the bundle', 'A treemap shows which dependency the extra weight came from.', 'bundle-analyzer-chunk'],
      ['Fail the build over the budget', 'A limit written in a wiki page does not stop a change.', 'bundle-budget-ci-gate'],
    ]],
    ['Get files sooner', [
      ['Preconnect in the right mode', 'Without crossorigin, the warmed connection is no use to a font.', 'preconnect-fonts'],
      ['Preload this page, prefetch the next', 'Six preloads for later pages slowed the hero image.', 'prefetch-vs-preload'],
      ['Put a hash in file names', 'Then a file can be cached for a long time and still be replaced.', 'cache-control-static'],
      ['Show the saved copy, then refresh it', 'Two seconds of skeleton for data that had not changed.', 'stale-while-revalidate'],
      ['Let a release get past the service worker', 'Old HTML asked for script files that had been deleted.', 'service-worker-stale'],
      ['Do not load a whole cache at start', 'As it filled, a cache hit stopped saving any time.', 'the-cache-that-slowed-the-start'],
    ]],
    ['Paint the main content', [
      ['Find the real largest element', 'If another element is the LCP, hero image work may not move it.', 'lcp-not-hero-image'],
      ['Do not lazy load what is on screen', 'loading="lazy" on an image already on screen delays it.', 'image-lazy-above-fold'],
      ['Measure before inlining CSS', '11 KB inlined on every page made repeat visits slower.', 'critical-css-myth'],
      ['Skip rendering far off screen', 'content-visibility needs a size held for what it skips.', 'content-visibility-sections'],
    ]],
    ['Send and run less code', [
      ['Let the bundler drop unused code', 'One helper can pull in a whole library.', 'tree-shaking-side-effects'],
      ['Split by what each route imports', 'One vendor chunk made every route download 331 KB.', 'monorepo-shared-chunk'],
      ['Hydrate only what responds', 'Twelve sections hydrated at once, and one toggle ignored taps.', 'partial-hydration-islands'],
      ['Load rarely used widgets on demand', 'A chat widget held the main thread for 600 ms at load.', 'defer-third-party'],
    ]],
    ['Answer input quickly', [
      ['Paint the answer first', 'A tick in a box should not wait for a quarter second of work.', 'inp-long-tasks'],
      ['Give the browser a frame', 'Awaiting a resolved promise does not show your new label.', 'microtasks-before-render'],
      ['Move heavy work to a worker', 'postMessage keeps Dates and Maps but drops class methods.', 'structured-clone-postmessage'],
      ['Mark listeners passive if they never cancel', 'The browser may wait for the listener before it scrolls.', 'passive-scroll-listener'],
      ['Render only the rows in view', '3,000 rows were rendered again on every keystroke.', 'virtualize-or-paginate'],
      ['Check that memo skips anything', 'An inline object prop makes React.memo compare and never skip.', 'memo-when-it-lies'],
      ['Split a busy context', 'One value changes and every consumer renders.', 'context-rerender-storm'],
    ]],
    ['Keep it still and smooth', [
      ['Give media its shape early', 'Text jumps when an image with no size arrives.', 'aspect-ratio-media'],
      ['Plan the web font swap', 'A late font can move every line on the page.', 'font-loading-cls'],
      ['Animate transform and opacity', 'Animating width or top redoes layout on every frame.', 'css-transition-gpu'],
      ['Reorder lists with FLIP', 'Move with a transform, not with top and left.', 'layout-animation-flip'],
      ['Drive scroll effects from CSS', 'A scroll listener lags when the main thread is busy.', 'scroll-driven-animation'],
    ]],
  ],
  more: [
    ['Performance rounds in interviews', 'guide:performance-round'],
    ['Moving work off the main thread', 'guide:moving-work-off-the-main-thread'],
    ['Fast navigation without stale pages', 'guide:fast-navigation-without-stale-pages'],
  ],
}, {
  slug: 'forms',
  title: 'Forms on one screen',
  description: 'What makes a web form work, from the label to the saved record. Every line opens a case or guide where you can see the fault.',
  groups: [
    ['Name and shape the fields', [
      ['Give every field a label that stays', 'A placeholder used as the label vanishes when people type.', 'placeholder-was-the-only-label'],
      ['Put each label next to its field', 'With equal spacing, people pause to work out which label fits which box.', 'gestalt-spacing-as-syntax'],
      ['Cut fields first, then group the rest', 'Fourteen fields on one page feel heavier than the same fields in steps.', 'miller-chunking-forms'],
      ['Say what each field is for', 'Without autocomplete values, password managers have to guess.', 'autocomplete-attributes'],
      ['Put custom controls in the form', 'A rating showed a value and the form sent nothing for it.', 'the-rating-the-form-never-sent'],
    ]],
    ['Let people type', [
      ['Give each value a string from the start', 'Late data flipped a field to controlled while someone was typing.', 'controlled-uncontrolled-inputs'],
      ['Wait for input composition to end', 'Enter sent a half typed Japanese message.', 'enter-sends-while-composing'],
      ['Use a text field for amounts', 'The scroll wheel changed a focused number.', 'amount-changes-when-scrolling'],
      ['Read numbers as numbers', 'Adding two fields gave 510 instead of 15.', 'input-numbers-join-as-text'],
      ['Count characters as people see them', 'One emoji can count as eight, and a cut can split it.', 'emoji-counts-as-eight'],
      ['Keep the box above the phone keyboard', 'The keyboard covered a message box fixed to the bottom.', 'keyboard-covers-the-input'],
      ['Do not trap the Tab key', 'A code box that indents on Tab held keyboard users inside.', 'keyboard-trap-escape'],
    ]],
    ['Say what is wrong', [
      ['Clear a custom error as they type', 'A message left set kept the form from ever submitting.', 'the-name-that-stayed-taken'],
      ['Mark the field, not only the top', 'One box of errors with no field marked leaves people stuck.', 'cognitive-load-error-recovery'],
      ['Announce the error', 'A red border says nothing to a screen reader.', 'aria-live-polite-errors'],
      ['Use the error colour only for errors', 'Red hints, borders and a banner hid the one real error.', 'von-restorff-error-state'],
    ]],
    ['Send and save', [
      ['Set the type of every button', 'A Show password button with no type sent the form.', 'button-submits-the-form'],
      ['Await each save', 'await inside forEach showed success before anything was saved.', 'foreach-does-not-wait'],
      ['Keep steps in the history', 'Back left a three step sign up and threw away every answer.', 'form-multi-step-wizard'],
      ['Make impossible states impossible', 'Three booleans allowed loading, failed and done at once.', 'finite-state-machines-ui'],
      ['Check a version on save', 'A second save silently undid the first person\'s change.', 'optimistic-lock-version'],
      ['Keep unsent work on disk', 'Closing the tab lost saves that were only in memory.', 'offline-queue-sync'],
      ['Accept only the fields you asked for', 'One extra field in a request made a user an administrator.', 'a-field-nobody-put-on-the-form'],
    ]],
  ],
  more: [
    ['Forms that help people finish', 'guide:forms-that-help'],
  ],
}];

module.exports = maps.map((m) => ({
  ...m,
  groups: m.groups.map(([name, rows]) => ({ name, rows: rows.map(([label, line, unit]) => ({ label, line, url: url(unit) })) })),
  more: m.more.map(([label, unit]) => ({ label, url: url(unit) })),
}));
