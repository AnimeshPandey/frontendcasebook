// The trace reading drills: the words here, the timings from scripts/traces/record.mjs.
const recordings = require('./traceRecordings.json');
const manifest = require('./manifest.json');

const CHECKED = '30 December 2026';
const DEVTOOLS = ['Chrome DevTools: Performance features reference', 'https://developer.chrome.com/docs/devtools/performance/reference'];

const DRILLS = [
  {
    slug: 'the-button-that-answered-late',
    title: 'The button that answered late',
    description: 'Read a recorded trace of one click and name why the screen took so long to change.',
    lede: 'A person presses "Build report". Nothing happens for a moment, then the answer appears.',
    setup: 'The handler does a large amount of arithmetic and then writes one line of text.',
    question: 'What kept the screen from changing?',
    choices: [
      { label: 'One long task in the click handler', good: true, outcome: 'The script runs inside the click from start to finish, and the first paint comes after it ends.' },
      { label: 'A slow network request that the handler waits for', good: false, outcome: 'There is no request in this recording. The network has no rows at all.' },
      { label: 'Style and layout work on a very large page', good: false, outcome: 'There is one button and one paragraph. The time is in script.' },
    ],
    look: [
      'In the first recording, Click and Script cover the same long stretch. The first paint is at the end of it.',
      'In the repaired one, the handler writes "Working" and then yields before each part. A paint arrives early.',
      'The whole job takes longer in the repaired recording. What improved is how soon the person sees an answer.',
    ],
    broken: "button.addEventListener('click', () => {\n  let total = 0;\n  for (let n = 0; n < 40; n++) total += part(n);\n  out.textContent = 'Done: ' + Math.round(total);\n});",
    fixed: "button.addEventListener('click', async () => {\n  out.textContent = 'Working.';\n  let total = 0;\n  for (let n = 0; n < 40; n++) {\n    await new Promise((resolve) => setTimeout(resolve));\n    total += part(n);\n  }\n  out.textContent = 'Done: ' + Math.round(total);\n});",
    cases: ['inp-long-tasks'],
    sources: [['web.dev: Optimize long tasks', 'https://web.dev/articles/optimize-long-tasks'], DEVTOOLS],
  },
  {
    slug: 'the-bars-that-measured-each-other',
    title: 'The bars that measured each other',
    description: 'Read a recorded trace of one click that resizes 600 bars and name what makes it slow.',
    lede: 'A person presses "Fit the bars". Six hundred short bars change width, far more slowly than that sounds.',
    setup: 'The handler sets each bar to a share of the width of the list.',
    question: 'What is the time spent on?',
    choices: [
      { label: 'Painting six hundred bars on the screen at once', good: false, outcome: 'The Paint row is tiny, and it comes after the work is over.' },
      { label: 'Layout done again for every bar, because each turn reads and then writes', good: true, outcome: 'The Layout row counts one layout for each bar. Reading offsetWidth after a style change forces the browser to lay the page out there and then.' },
      { label: 'The loop itself, which is too long for JavaScript to run quickly', good: false, outcome: 'The repaired version runs the same six hundred turns. Its script is short.' },
    ],
    look: [
      'Count the layouts. One click should not need hundreds of them.',
      'The repair reads the width once, before the first write, and the browser lays the page out once.',
    ],
    broken: "for (const bar of bars) {\n  bar.style.width = (list.offsetWidth * 0.6) + 'px';\n}",
    fixed: "const width = list.offsetWidth * 0.6;\nfor (const bar of bars) {\n  bar.style.width = width + 'px';\n}",
    cases: [],
    sources: [['web.dev: Avoid large, complex layouts and layout thrashing', 'https://web.dev/articles/avoid-large-complex-layouts-and-layout-thrashing'], DEVTOOLS],
  },
  {
    slug: 'the-picture-nobody-asked-for',
    title: 'The picture nobody asked for',
    description: 'Read a recorded page load and name why the main picture appears late.',
    lede: 'The heading of a sale page shows at once. The large picture under it arrives much later.',
    setup: 'The test server waits before it answers: longest for the script, a little less for the picture.',
    question: 'Why is the picture late?',
    choices: [
      { label: 'The picture file is large and takes long to travel', good: false, outcome: 'The request for it takes about as long in both recordings. The difference is when it starts.' },
      { label: 'The script is slow to run once it has arrived', good: false, outcome: 'Script barely shows on the main thread. The waiting is on the network.' },
      { label: 'The address is known only after the script', good: true, outcome: 'The request for the picture begins after the request for the script ends. Two waits sit end to end.' },
    ],
    look: [
      'Read the network rows from the top. A request that starts just after another ends was probably waiting for it.',
      'With the address in the HTML, the browser asks for the picture at the same time as the script.',
    ],
    broken: '<img alt="Sale" width="1200" height="630">\n<script src="app.js" defer></script>\n\n// app.js\ndocument.querySelector(\'img\').src = \'hero.png\';',
    fixed: '<img src="hero.png" alt="Sale" width="1200" height="630" fetchpriority="high">\n<script src="app.js" defer></script>',
    cases: ['image-lazy-above-fold'],
    sources: [['web.dev: Optimize Largest Contentful Paint', 'https://web.dev/articles/optimize-lcp'], DEVTOOLS],
  },
  {
    slug: 'the-page-that-stayed-blank',
    title: 'The page that stayed blank',
    description: 'Read a recorded page load where the text is in the HTML and still cannot be read.',
    lede: 'A page with a heading and one sentence shows nothing to read for well over a second.',
    setup: 'The text is in the HTML. The page asks for one web font, and the test server is slow to send it.',
    question: 'What is keeping the words off the screen?',
    choices: [
      { label: 'The text waits, invisible, for the web font to arrive', good: true, outcome: 'Largest Contentful Paint comes just after the font request ends. With font-display: block the browser draws the text invisibly for a short time, long enough to cover this wait, and only then shows another font.' },
      { label: 'The HTML arrives slowly, so there is no text to draw', good: false, outcome: 'The page request is over early in the recording. The words were already there.' },
      { label: 'A script holds up the parser before the heading', good: false, outcome: 'The script is at the end of the body and only waits for fonts. It blocks nothing above it.' },
    ],
    look: [
      'Compare the end of the font request with Largest Contentful Paint.',
      'In this browser, First Contentful Paint is reported early in both recordings, although the first one shows no words then. Do not read it as proof that a person could see anything.',
      'With font-display: swap the words show in another font at once, then change. Plan for the change of size.',
    ],
    broken: "@font-face {\n  font-family: Poster;\n  src: url(poster.ttf);\n  font-display: block;\n}",
    fixed: "@font-face {\n  font-family: Poster;\n  src: url(poster.ttf);\n  font-display: swap;\n}",
    cases: ['font-loading-cls'],
    sources: [['MDN: font-display', 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@font-face/font-display'], DEVTOOLS],
  },
  {
    slug: 'the-account-page-in-single-file',
    title: 'The account page in single file',
    description: 'Read a recorded page load with three data requests and name why it is slow to be ready.',
    lede: 'An account page says "Loading" for much longer than any one of its requests takes.',
    setup: 'The page needs a profile, orders and messages. None of the three needs an answer from another.',
    question: 'What would you change?',
    choices: [
      { label: 'Make the server answer each of the three faster', good: false, outcome: 'It would help, but the page would still add the three waits together.' },
      { label: 'Ask for all three at the same time and wait once', good: true, outcome: 'The requests are drawn like stairs: each starts when the one before it ends. Nothing in them requires that order.' },
      { label: 'Show the word "Loading" later, so it is seen for less time', good: false, outcome: 'The page would be ready no sooner.' },
    ],
    look: [
      'Stairs in the network rows mean requests are waiting for each other.',
      'All three requests are already on their way when Promise.all receives them. It rejects as soon as one promise rejects, so decide what the page shows then.',
    ],
    broken: "await get('profile');\nawait get('orders');\nawait get('messages');",
    fixed: "await Promise.all([\n  get('profile'),\n  get('orders'),\n  get('messages'),\n]);",
    cases: ['async-await-sequential-trap'],
    sources: [['MDN: Promise.all()', 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/all'], DEVTOOLS],
  },
];

const KINDS = ['Click', 'Script', 'Timer', 'Parse HTML', 'Style', 'Layout', 'Paint', 'Event'];
const ms = (n) => `${n < 1 ? 'under 1' : Math.round(n)} ms`;

function draw(t, axis) {
  const place = (start, dur) => ({ left: +((start / axis) * 100).toFixed(2), width: +((dur / axis) * 100).toFixed(2) });
  const main = KINDS.map((name) => {
    const bars = t.main.filter((b) => b.label === name);
    if (!bars.length) return null;
    const times = bars.reduce((n, b) => n + b.count, 0);
    const longest = Math.max(...bars.map((b) => b.longest));
    const busy = bars.reduce((n, b) => n + b.busy, 0);
    // A joined bar is drawn as tall as the share of it that was busy.
    const drawn = bars.map((b) => ({ ...place(b.start, b.dur), height: b.count === 1 || !b.dur ? 100 : Math.max(15, Math.min(100, Math.round((b.busy / b.dur) * 100))) }));
    return { name, value: times === 1 ? ms(longest) : `${times} times, ${ms(busy)} in all, longest ${ms(longest)}`, bars: drawn };
  }).filter(Boolean);
  const network = t.network.map((n) => ({ name: n.label, value: `from ${ms(n.start)} to ${ms(n.start + n.dur)}`, bars: [{ ...place(n.start, n.dur), height: 100 }] }));
  const marks = t.marks.map((m) => ({ name: m.label, value: `at ${ms(m.at)}`, bars: [{ ...place(m.at, 0), height: 100 }] }));
  return [
    { title: 'Main thread', rows: main },
    { title: 'Network', rows: network },
    { title: 'Moments', rows: marks },
  ].filter((group) => group.rows.length);
}

module.exports = DRILLS.map((drill) => {
  const pair = recordings.traces[drill.slug];
  if (!pair) throw new Error(`Trace drill without a recording: ${drill.slug}`);
  const end = (t) => Math.max(...[...t.main, ...t.network].map((b) => b.start + b.dur), ...t.marks.map((m) => m.at));
  // Both recordings share one scale, so their lengths can be compared by eye.
  const axis = Math.ceil(Math.max(end(pair.broken), end(pair.fixed)) / 100) * 100;
  return {
    ...drill,
    cases: drill.cases.map((slug) => {
      const found = manifest.cases.find((c) => c.slug === slug && c.status === 'live');
      if (!found) throw new Error(`Trace drill: no live case "${slug}"`);
      return { slug, title: found.title };
    }),
    checked: CHECKED,
    axis,
    before: draw(pair.broken, axis),
    after: draw(pair.fixed, axis),
    environment: { browser: recordings.browser, slowdown: recordings.slowdown, recorded: recordings.recorded },
  };
});
