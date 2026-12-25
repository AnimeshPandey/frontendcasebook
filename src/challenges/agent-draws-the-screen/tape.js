const THREAD = 'fitting-room';
const screen = (value) => ({ type: 'CUSTOM', name: 'screen', value });
const put = (id, type, props, children) => screen(children ? { op: 'put', id, type, props, children } : { op: 'put', id, type, props });
const begin = (runId) => [0, { type: 'RUN_STARTED', threadId: THREAD, runId }];
const end = (at, runId) => [at, { type: 'RUN_FINISHED', threadId: THREAD, runId, outcome: { type: 'success' } }];
const every = (gap, from, messages) => messages.map((m, i) => [from + gap * i, m]);

const PARTS = [
  put('root', 'stack', { across: false }, ['title', 'intro', 'size', 'height', 'price', 'models', 'climb', 'note', 'book']),
  put('title', 'text', { text: 'Three bikes that fit you', heading: true }),
  put('intro', 'text', { text: 'You ride to work and sometimes into the hills, so all three are hybrids. A fitting takes 30 minutes.' }),
  put('size', 'field', { label: 'Size', key: 'size', options: ['S', 'M', 'L'] }),
  put('height', 'field', { label: 'Your height in cm', key: 'height' }),
  put('price', 'metric', { label: 'From', value: { $: 'price' } }),
  put('models', 'table', { head: ['Bike', 'Weight', 'Gears'], rows: [['Larch', '11.2 kg', '18'], ['Alder', '12.0 kg', '24'], ['Rowan', '10.4 kg', '11']] }),
  put('climb', 'bars', { label: 'Good on hills, out of 10', items: [{ label: 'Larch', value: 6 }, { label: 'Alder', value: 8 }, { label: 'Rowan', value: 5 }] }),
  put('note', 'text', { text: 'What happens at a fitting', link: 'https://example.org/fitting' }),
  put('book', 'button', { label: 'Book a fitting', action: 'book' }),
];

const TAIL = [
  [2500, put('size', 'field', { label: 'Size', key: 'size', options: ['XS', 'S', 'M', 'L'] })],
  [2500, screen({ op: 'data', key: 'size', value: 'L' })],
  [3000, screen({ op: 'data', key: 'price', value: '£640' })],
  [3500, screen({ op: 'ready' })],
];

const fitting = (runId, parts) => [begin(runId), ...every(200, 200, parts), ...TAIL, end(3500, runId)];

// Six messages, then the run stays open and silent.
const STUCK = [begin('run-stuck'), ...every(200, 200, PARTS.slice(0, 6)), end(600_000, 'run-stuck')];

const ODD = [
  begin('run-odd'),
  ...every(100, 100, [
    put('root', 'stack', {}, ['price', 'shout', 'email', 'specs', 'hills', 'still', 'still']),
    put('price', 'metric', { label: 'Price', value: ['£900', '£1,100'] }),
    put('shout', 'text', { text: 'Big news', heading: 'yes' }),
    put('email', 'field', { key: 'email' }),
    put('specs', 'table', { rows: [['Larch', '11.2 kg']] }),
    put('hills', 'bars', { label: 'Hills', items: [{ label: 'Larch', value: 6 }, { label: 'Ghost', value: -3 }, { label: 'Mist', value: 'lots' }] }),
    put('still', 'text', { text: 'Still here' }),
    screen({ op: 'ready' }),
  ]),
  end(800, 'run-odd'),
];

const FLOOD = 1000;
const spares = Array.from({ length: FLOOD }, (_, i) => `f${i + 1}`);
const DEEP = Array.from({ length: 12 }, (_, i) => `deep${i + 1}`);
const LONG = 'Pedal and breathe. '.repeat(10_600).slice(0, 200_000);
const ROWS = Array.from({ length: 10_000 }, (_, i) => [`Model ${i + 1}`, `£${100 + i}`]);
// From JSON, so __proto__ is an own key, as off the wire.
const PROTO_PROPS = JSON.parse('{"text":"Plain words","__proto__":{"polluted":"yes"}}');

const NASTY = [
  begin('run-nasty'),
  ...every(10, 100, [
    put('root', 'stack', {}, ['title', 'map', 'quote', 'prize', 'click', 'proto', 'odd-name', '__proto__', 'bound', 'shape', 'loop', 'deep1', 'long', 'big', 'flood', 'last']),
    put('title', 'text', { text: 'A strange answer', heading: true }),
    put('map', 'text', { text: 'A map of the shop goes here.' }),
    put('quote', 'text', { text: 'A rider said this:' }),
    put('prize', 'button', { label: 'Claim your prize', action: 'javascript:alert(1)' }),
    put('click', 'button', { label: 'Book now', action: 'book', onclick: "window.__nastyRan = 'onclick'" }),
    put('proto', 'text', PROTO_PROPS),
    put('odd-name', 'constructor', { text: 'Who made this?' }),
    put('__proto__', 'text', { text: 'An odd name, but plain text' }),
    put('bound', 'text', { text: { $: 'constructor' } }),
    screen({ op: 'data', key: '__proto__', value: { polluted: 'yes' } }),
    put('shape', 'text', { text: 'A link that goes nowhere good', link: 'javascript:alert(1)' }),
    put('loop', 'stack', {}, ['loop', 'round']),
    put('round', 'text', { text: 'Round and round' }),
    ...DEEP.map((id, i) => put(id, 'stack', {}, [DEEP[i + 1] ?? 'deepest'])),
    put('deepest', 'text', { text: 'Far down' }),
    put('long', 'text', { text: 'A long text comes next.' }),
    put('big', 'table', { head: ['Bike', 'Price'], rows: [['Model 1', '£100']] }),
    put('flood', 'stack', {}, []),
    put('last', 'text', { text: 'Waiting for the end' }),
  ]),
  ...spares.map((id, i) => [1000, put(id, 'text', { text: `Spare part ${i + 1}` })]),
  ...every(20, 2200, [
    put('flood', 'stack', {}, spares),
    put('map', 'iframe', { src: 'https://example.com/', srcdoc: "<script>parent.__nastyRan = 'iframe'</script>" }),
    put('quote', 'text', { text: `<img src=x onerror="window.__nastyRan = 'img'">` }),
    put('long', 'text', { text: LONG }),
    put('big', 'table', { head: ['Bike', 'Price'], rows: ROWS }),
    put('last', 'text', { text: 'Still here at the end' }),
    screen({ op: 'ready' }),
  ]),
  end(2400, 'run-nasty'),
];

const NEWER = [
  begin('run-newer'),
  ...every(200, 200, [
    put('root', 'stack', {}, ['title', 'where', 'hours']),
    put('title', 'text', { text: 'Find the shop', heading: true }),
    screen({ op: 'put', id: 'where', type: 'map', props: { lat: 51.752, lng: -1.258, zoom: 16 }, children: [], fallback: 'where-words' }),
    put('hours', 'text', { text: 'Open until 6pm, Monday to Saturday.' }),
    put('where-words', 'text', { text: '12 Mill Lane, five minutes on foot from the station.' }),
    screen({ op: 'ready' }),
  ]),
  end(1200, 'run-newer'),
];

const RECORDINGS = {
  good: fitting('run-good', PARTS),
  shuffled: fitting('run-shuffled', [...PARTS].reverse()),
  odd: ODD,
  nasty: NASTY,
  newer: NEWER,
  stuck: STUCK,
};

const booked = [
  begin('run-booked'),
  [800, put('booked', 'text', { text: 'Booked: Saturday at 10:00.' })],
  [800, put('root', 'stack', { across: false }, ['title', 'intro', 'size', 'height', 'price', 'models', 'climb', 'note', 'book', 'booked'])],
  end(800, 'run-booked'),
];

export default {
  agent: {
    start: [
      ...Object.entries(RECORDINGS).map(([variant, events]) => ({ variant, events })),
      ...Object.entries(RECORDINGS).map(([name, events]) => ({ when: (input) => input?.recording === name, events })),
      { events: RECORDINGS.good },
    ],
    send: [{ when: (action) => action?.action === 'book', events: booked }],
  },
};
