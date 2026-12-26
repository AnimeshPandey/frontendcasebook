const manifest = require('./manifest.json');

const title = (slug) => {
  const found = manifest.cases.find((c) => c.slug === slug && c.status === 'live');
  if (!found) throw new Error(`Broken page: no live case "${slug}"`);
  return found.title;
};
const p = (text, cls = '') => `<div data-p class="${cls}">${text}</div>`;
const bug = (text, cls = '') => `<div data-bug class="${cls}">${text}</div>`;
const card = (...parts) => `<div class="bp-card">${parts.join('')}</div>`;
const row = (...parts) => `<div class="bp-row">${parts.join('')}</div>`;

const PAGES = [
  ['flex-min-width-zero', 'The email address pushes out of its card. A flex child will not shrink below its longest word until it has min-width: 0.',
    `<div class="bp-card bp-narrow">${p('Your account', 'bp-h')}${bug('alexandra.featherstonehaugh@example.org', 'bp-spill')}${p('Change password', 'bp-btn')}</div>`],
  ['optional-chaining-null-ui', 'A missing price reached the screen as NaN. Decide what to show when a number is not there.',
    card(p('Basket', 'bp-h'), row(p('Notebook'), p('£4.00')), row(p('Pen'), p('£1.50')), row(p('Total'), bug('£NaN', 'bp-strong')), p('Pay', 'bp-btn bp-main'))],
  ['icu-plurals-polish', 'One thing is not "1 items". Plural rules differ by language, so let the platform choose the word.',
    card(p('Your basket', 'bp-h'), bug('1 items in your basket'), row(p('Teapot'), p('£18.00')), p('Checkout', 'bp-btn bp-main'))],
  ['color-contrast-not-alone', 'The delivery note is pale grey on white. Many people cannot read it at all, especially outside.',
    card(p('Order summary', 'bp-h'), row(p('Lamp'), p('£32.00')), bug('Delivery is not included in this price', 'bp-faint'), p('Continue', 'bp-btn bp-main'))],
  ['color-contrast-not-alone', 'Colour is the only sign of which server is down. Add a word or a shape.',
    card(p('Servers', 'bp-h'), row(p('Mumbai'), bug('<span class="bp-dot bp-green"></span><span class="bp-dot bp-red"></span>', 'bp-dots')), p('Both checked a minute ago', 'bp-quiet'), p('Refresh', 'bp-btn'))],
  ['touch-target-44px', 'The close button is a few pixels wide. A thumb will miss it and tap what is behind.',
    card(row(p('A new version is ready', 'bp-h'), bug('<span class="bp-tiny">×</span>', 'bp-hit')), p('Reload to get it.'), p('Reload', 'bp-btn bp-main'))],
  ['cognitive-load-error-recovery', 'The error says nothing about what is wrong or what to do next.',
    card(p('Add a card', 'bp-h'), p('4000 1234 5678 901', 'bp-field'), bug('Error: invalid input (code 422)', 'bp-error'), p('Save card', 'bp-btn bp-main'))],
  ['loss-aversion-delete', 'The dangerous choice is the big friendly button. Make the safe choice the easy one.',
    card(p('Delete your account?', 'bp-h'), p('Everything you made will be removed.'), bug('Yes, delete everything', 'bp-btn bp-main bp-big'), p('keep it', 'bp-link'))],
  ['empty-state-action', 'An empty screen with no way out. Say what happened and offer the next step.',
    card(p('Invoices', 'bp-h'), p('Filter: March', 'bp-field'), bug('No results.', 'bp-empty'))],
  ['fake-loading-progress', 'Progress passed 100%. A bar that is made up stops being believed.',
    card(p('Uploading photos', 'bp-h'), p('holiday.zip'), bug('<span class="bp-bar"><i></i></span> 112%'), p('Cancel', 'bp-btn'))],
  ['recurring-event-dst-drift', 'The date could not be read and the failure went straight to the screen.',
    card(p('Team meeting', 'bp-h'), p('Every other Tuesday'), bug('Next: Invalid Date', 'bp-strong'), p('Add to calendar', 'bp-btn'))],
  ['toast-stack-limit', 'The message sits on top of the Pay button just when it is needed.',
    card(p('Total £42.00', 'bp-h'), p('Card ending 0000'), `<div class="bp-over">${p('Pay £42.00', 'bp-btn bp-main')}${bug('Tip: you can save this card', 'bp-toast')}</div>`)],
  ['pagination-cursor', 'The same order appears twice: a new order arrived and pushed everything down a page.',
    card(p('Orders, page 2', 'bp-h'), bug('#1042 · Rahul'), p('#1041 · Mei'), bug('#1042 · Rahul'), p('Next page', 'bp-btn'))],
  ['key-prop-identity', 'Bread is wearing the note that belonged to the deleted Milk. The list matched rows by position, not by identity.',
    card(p('Shopping list', 'bp-h'), p('You just deleted “Milk”', 'bp-banner'), bug('Bread · “semi-skimmed, please”'), p('Eggs · “a dozen”'), p('Apples'), p('Add item', 'bp-btn'))],
  ['markdown-render-sanitize', 'The asterisks are meant to be bold. The answer is shown as raw Markdown.',
    card(p('Assistant', 'bp-h'), p('When is my refund?'), bug('Your refund is **on its way** and should arrive **within 5 days**.'), p('Ask another', 'bp-btn'))],
  ['structured-output-json', 'An object was printed where a name should be. Check the shape of the data before drawing it.',
    card(p('Booking', 'bp-h'), row(p('Guest'), bug('[object Object]')), row(p('Nights'), p('2')), p('Confirm', 'bp-btn bp-main'))],
  ['grid-auto-fr-trap', 'The last column is too narrow and cuts the price in half.',
    card(p('Plans', 'bp-h'), `<div class="bp-cols">${p('Starter plan for one')}${p('5 GB')}${bug('£1,200', 'bp-cut')}</div>`, p('Choose', 'bp-btn'))],
  ['z-index-stacking-context', 'The open menu slides under the card below it.',
    `${card(p('Report', 'bp-h'), p('Export ▾', 'bp-btn'), `<div class="bp-menu">${bug('CSV<br>Excel<br>PDF')}</div>`)}<div class="bp-card bp-cover">${p('This month', 'bp-h')}${p('1,204 visits')}</div>`],
  ['aspect-ratio-media', 'The round photo is squashed. Give pictures a ratio and let them crop.',
    card(row(bug('<span class="bp-face bp-squash"></span>'), p('Priya Nair', 'bp-h')), p('Joined last week'), p('Say hello', 'bp-btn'))],
  ['viewport-units-mobile', 'The bottom bar covers the button. A full-height screen on a phone is not 100vh.',
    card(p('Step 2 of 3', 'bp-h'), p('Where should we send it?'), `<div class="bp-under">${p('Continue', 'bp-btn bp-main')}${bug('Home · Search · Account', 'bp-dock')}</div>`)],
  ['derived-state-anti-pattern', 'The total is out of date: £12 and £23 make £35. It was stored once and never worked out again.',
    card(p('Basket', 'bp-h'), row(p('Candle'), p('£12')), row(p('Vase'), p('£23')), row(p('Total'), bug('£12', 'bp-strong')), p('Pay', 'bp-btn bp-main'))],
  ['single-writer-principle', 'The badge says 3 and the basket holds 2. Two places keep their own count.',
    card(row(p('Shop', 'bp-h'), bug('Basket (3)', 'bp-badge')), p('Mug · £9'), p('Spoon · £3'), bug('2 items', 'bp-quiet'))],
  ['idempotency-retry', 'One tap, two charges: the request was retried and the server did it twice.',
    card(p('Recent payments', 'bp-h'), bug('12:04 · Cinema · £24.00'), bug('12:04 · Cinema · £24.00'), p('09:30 · Coffee · £3.20'), p('Help', 'bp-btn'))],
  ['fetch-race-abort', 'The box says "rose" but the list answers "re". An older reply arrived last.',
    card(p('Find a plant', 'bp-h'), p('rose', 'bp-field'), bug('Redwood<br>Reed<br>Rhubarb'), p('Clear', 'bp-btn'))],
  ['von-restorff-error-state', 'Everything shouts, so nothing stands out. Which plan are they suggesting?',
    card(p('Pick a plan', 'bp-h'), bug('Basic <b>★ Most popular</b>'), bug('Plus <b>★ Most popular</b>'), bug('Pro <b>★ Most popular</b>'), p('Continue', 'bp-btn bp-main'))],
  ['autocomplete-attributes', 'The password is shown in plain letters to anyone looking over your shoulder.',
    card(p('Sign in', 'bp-h'), p('sam@example.org', 'bp-field'), bug('tulip-orbit-42', 'bp-field'), p('Sign in', 'bp-btn bp-main'))],
  ['secrets-in-client-bundle', 'A server key is printed in the page. Anything the browser has, its user has.',
    card(p('Something went wrong', 'bp-h'), p('We could not load your report.'), bug('request failed: api_key=EXAMPLE-NOT-REAL', 'bp-code'), p('Try again', 'bp-btn'))],
  ['error-boundary-recovery', 'A programmer’s error message reached the reader, and nothing else on the screen survived.',
    card(p('Dashboard', 'bp-h'), bug('TypeError: Cannot read properties of undefined (reading "map")', 'bp-code'), p('Help', 'bp-btn'))],
  ['offline-queue-sync', '"Saved" is not true yet: there is no connection. Say it is waiting to be sent.',
    card(p('You are offline', 'bp-banner'), p('Visit notes', 'bp-h'), p('Gate code changed.'), bug('✓ Saved', 'bp-strong'), p('Add note', 'bp-btn'))],
  ['undo-destructive-action', 'The message is gone for good on one tap, with no undo and no question.',
    card(p('Inbox', 'bp-h'), p('Lease agreement · today'), p('Photos from Sunday'), bug('Deleted forever.', 'bp-banner'), p('Compose', 'bp-btn'))],
];

module.exports = PAGES.map(([slug, why, html]) => ({ slug, why, html, title: title(slug) }));
