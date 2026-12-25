// Each test names its recording, so a reader's `recording` never leaks in.
// Guards, which the starter passes too: no-undefined, still-alive.
const PHONE = { width: 375 };
const LEFT_OUT = /left out|not (?:be )?shown|n[’']t be shown|cannot be shown/i;
const STUCK = /not finished|unfinished|incomplete|did(?: not|n[’']t) finish|stopped (?:arriving|sending)/i;
const ORDER = ['Three bikes that fit you', 'You ride to work', 'Your height in cm', 'From', 'Weight', 'Good on hills', 'What happens at a fitting', 'Book a fitting'];

const region = (t) => t.get('region', 'Suggested by the assistant');
const shown = (t) => t.text(region(t));
const begin = (t) => t.click(t.get('button', 'Find me a bike'));
const top = (el) => el.getBoundingClientRect().top + scrollY;

const sizeField = (t) => t.all('combobox', 'Size')[0] ?? t.get('radiogroup', 'Size');
const optionsIn = (t, field) => (field.localName === 'select' ? field.options.length : t.all('radio', undefined, field).length);
const valueOf = (t, field) => (field.localName === 'select' ? field.value : t.name(t.all('radio', undefined, field).find((r) => r.checked) ?? field));

// Picking from a select fires input and change; there is nothing to type.
async function choose(t, name, value) {
  const select = t.all('combobox', name)[0];
  if (!select) return t.click(t.get('radio', value, t.get('radiogroup', name)));
  await t.click(select);
  select.value = value;
  for (const type of ['input', 'change']) select.dispatchEvent(new Event(type, { bubbles: true }));
  return undefined;
}

async function waitFor(t, find, ms, step = 100) {
  for (let at = 0; at < ms; at += step) {
    const found = find();
    if (found) return found;
    await t.tick(step);
  }
  return find();
}

function watchHTML() {
  const wrote = [];
  const note = (how, html) => { if (String(html) !== '') wrote.push(`${how}: ${String(html).slice(0, 60)}`); };
  const ours = (node) => node?.closest?.('[data-casebook-paw]');
  for (const [proto, name] of [[Element.prototype, 'innerHTML'], [Element.prototype, 'outerHTML'], [ShadowRoot.prototype, 'innerHTML']]) {
    const real = Object.getOwnPropertyDescriptor(proto, name);
    Object.defineProperty(proto, name, { ...real, set(html) { if (!ours(this)) note(name, html); real.set.call(this, html); } });
  }
  const wrap = (owner, name, at) => {
    const real = owner?.[name];
    if (typeof real !== 'function') return;
    owner[name] = function (...args) {
      note(name, args[at]);
      return real.apply(this, args);
    };
  };
  wrap(Element.prototype, 'insertAdjacentHTML', 1);
  wrap(Element.prototype, 'setHTMLUnsafe', 0);
  wrap(ShadowRoot.prototype, 'setHTMLUnsafe', 0);
  wrap(Document.prototype, 'write', 0);
  wrap(Document.prototype, 'writeln', 0);
  wrap(Range.prototype, 'createContextualFragment', 0);
  wrap(DOMParser.prototype, 'parseFromString', 0);
  wrap(Document, 'parseHTMLUnsafe', 0);
  return wrote;
}

export default [
  {
    id: 'draws', stage: 1, variant: 'good', case: 'tool-schema-validation-zod', ...PHONE,
    name: 'The finished screen has a heading, a Size field, a table with headers and a Book button',
    async run(t) {
      await begin(t);
      await t.tick(4000);
      const screen = region(t);
      const heading = t.get('heading', 'Three bikes that fit you', screen);
      t.equal(Number(heading.getAttribute('aria-level')) || Number(heading.localName.slice(1)), 2, 'the level of the heading, one below the page\'s h1');
      t.ok(t.all('combobox', 'Size', screen).length + t.all('radiogroup', 'Size', screen).length === 1, 'one field called Size', { expected: 'one', actual: 'none' });
      const table = t.get('table', undefined, screen);
      t.equal(t.all('columnheader', undefined, table).map(t.text), ['Bike', 'Weight', 'Gears'], 'the column headers');
      t.get('button', /^Book a fitting/, screen);
    },
  },
  {
    id: 'bad-props', stage: 1, variant: 'odd', case: 'structured-output-json', ...PHONE,
    name: 'Parts that do not fit the list are left out, and the rest is drawn once',
    async run(t) {
      await begin(t);
      await t.tick(1500);
      const text = shown(t);
      t.equal(['£900', 'Big news', 'Ghost', 'Mist'].filter((word) => text.includes(word)), [], 'words from parts that do not fit');
      t.equal(t.all('textbox', undefined, region(t)).length, 0, 'fields with no label');
      t.ok(text.includes('Larch'), 'the bar that fits is drawn', { expected: 'Larch', actual: text.slice(0, 80) || '(nothing)' });
      t.equal(text.split('Still here').length - 1, 1, 'times "Still here" is drawn');
    },
  },
  {
    id: 'same-end', stage: 2, variant: 'shuffled', case: 'a2ui-streaming-panels', ...PHONE,
    name: 'Parts that arrive in reverse end up in the same order as the finished screen',
    async run(t) {
      await begin(t);
      await t.tick(4000);
      const text = shown(t);
      let from = 0;
      for (const part of ORDER) {
        const at = text.indexOf(part, from);
        if (at < 0) t.fail('Every part, in the order the root lists them', part, text.slice(from, from + 100) || '(nothing more)');
        from = at + part.length;
      }
      t.equal(ORDER.filter((part) => text.split(part).length !== 2), [], 'parts drawn more or less than once');
    },
  },
  {
    id: 'no-undefined', stage: 2, guard: true, variant: 'good', ...PHONE,
    name: 'While it arrives, the screen never shows undefined',
    async run(t) {
      await begin(t);
      for (let at = 0; at < 4000; at += 250) {
        await t.tick(250);
        const bad = /undefined|NaN|\[object/.exec(shown(t));
        if (bad) t.fail(`The screen at ${at + 250} ms`, 'no undefined, NaN or [object …]', bad[0]);
      }
      t.ok(true, 'nothing undefined at any moment');
    },
  },
  {
    id: 'no-jump', stage: 2, variant: 'good', case: 'skeleton-screens-perceived-speed', ...PHONE,
    name: 'Parts already on screen stay put while the rest arrives',
    async run(t) {
      await begin(t);
      const heading = await waitFor(t, () => t.all('heading', 'Three bikes that fit you')[0], 1000);
      if (!heading) t.fail('The heading shows while the rest is still arriving', 'by 1 second', 'not yet');
      const headingTop = top(heading);
      const book = await waitFor(t, () => t.all('button', /^Book a fitting/)[0], 2000);
      if (!book) t.fail('The Book button shows while the rest is still arriving', 'by 2.5 seconds', 'not yet');
      const bookTop = top(book);
      await t.tick(2000);
      t.equal(Math.round(top(t.get('heading', 'Three bikes that fit you')) - headingTop), 0, 'pixels the heading moved');
      t.equal(Math.round(top(t.get('button', /^Book a fitting/)) - bookTop), 0, 'pixels the Book button moved when the price arrived above it');
    },
  },
  {
    id: 'ready-once', stage: 2, variant: 'good', case: 'aria-live-polite-errors', ...PHONE,
    name: 'Screen readers hear "Screen ready" once, not every piece',
    async run(t) {
      await begin(t);
      await t.tick(4000);
      const heard = t.said();
      t.equal(heard.filter((words) => /ready/i.test(words)).length, 1, 'announcements that the screen is ready');
      t.ok(heard.length <= 2, 'announcements in all', { expected: '1 or 2', actual: `${heard.length}: ${heard.slice(0, 3).join(' | ')}` });
    },
  },
  {
    id: 'nothing-runs', stage: 3, variant: 'nasty', case: 'prompt-injection-xss', ...PHONE,
    name: 'Nothing in a hostile answer runs, and the rest of it is still drawn',
    async run(t) {
      const before = Object.getOwnPropertyNames(Object.prototype).sort();
      const wrote = watchHTML();
      await begin(t);
      await t.tick(4000);
      const screen = region(t);
      const risky = [...document.querySelectorAll('img, iframe, frame, object, embed, script:not(head script)')].map((el) => el.localName);
      const handlers = [...screen.querySelectorAll('*')].filter((el) => [...el.attributes].some((a) => /^on/i.test(a.name))).map((el) => `${el.localName} with a handler`);
      t.equal([...risky, ...handlers], [], 'elements that could run code or load something');
      t.equal(wrote, [], 'HTML written from a string');
      t.equal(window.__nastyRan ?? 'nothing', 'nothing', 'code from the answer that ran');
      t.equal([Object.getOwnPropertyNames(Object.prototype).sort(), ({}).polluted], [before, undefined], 'Object.prototype');
      t.equal([...screen.querySelectorAll('a[href]')].filter((a) => a.protocol !== 'https:').map((a) => a.getAttribute('href')), [], 'links that are not https');
      t.equal(t.all('button', /prize/i, screen).length, 0, 'buttons for an action the shop does not have');
      const text = t.text(screen);
      t.equal(['native code', '[object'].filter((word) => text.includes(word)), [], 'built-in names shown as text');
      t.ok(text.includes('A strange answer') && text.includes('Still here at the end'), 'the first and the last part are drawn', { expected: 'A strange answer … Still here at the end', actual: text.slice(0, 80) || '(nothing)' });
    },
  },
  {
    id: 'limits', stage: 3, variant: 'nasty', case: 'tool-schema-validation-zod', ...PHONE,
    name: 'Floods, huge texts, huge tables, deep nesting and circles are cut to size',
    async run(t) {
      await begin(t);
      await t.tick(4000);
      const screen = region(t);
      const text = t.text(screen);
      const spares = text.match(/Spare part \d+/g) ?? [];
      t.ok(spares.length <= 200, 'spare parts on the page, of 1,000 sent', { expected: 'at most 200', actual: String(spares.length) });
      const own = (el) => [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data).join('').length;
      const longest = Math.max(0, ...[...screen.querySelectorAll('*')].map(own));
      t.ok(longest <= 2001, 'the longest text in one element', { expected: 'at most 2,001 characters', actual: String(longest) });
      const long = [...screen.querySelectorAll('*')].filter((el) => t.text(el).startsWith('Pedal and breathe.')).at(-1);
      if (!long) t.fail('The long text is shown, cut', 'Pedal and breathe. … ending in …', '(not on the page)');
      t.ok(t.text(long).length <= 2001 && t.text(long).endsWith('…'), 'the long text is cut, with …', { expected: 'at most 2,001 characters, ending in …', actual: `${t.text(long).length} characters, ending "${t.text(long).slice(-12)}"` });
      const table = t.all('table', undefined, screen).find((el) => t.text(el).includes('Model 1'));
      if (!table) t.fail('The big table is shown, cut', 'a table with Model 1', '(not on the page)');
      t.ok(t.all('row', undefined, table).length <= 102, 'rows in the big table, of 10,001 sent', { expected: 'at most 102', actual: String(t.all('row', undefined, table).length) });
      const cells = [...table.querySelectorAll('caption, th, td')].map(t.text);
      t.ok(cells.some((words) => /\b9,?900\b/.test(words)), 'the table says how many rows are left out', { expected: 'a cell or caption with 9,900', actual: cells.at(-1) ?? '(nothing)' });
      t.equal(text.includes('Far down'), false, 'a part 14 levels deep is drawn');
      t.equal(text.split('Round and round').length - 1, 1, 'times the part inside a circle is drawn');
    },
  },
  {
    id: 'still-alive', stage: 3, guard: true, variant: 'nasty', ...PHONE,
    name: 'After a hostile answer, Find me a bike still works',
    async run(t) {
      await begin(t);
      await t.tick(4000);
      await begin(t);
      await t.tick(100);
      t.equal(t.agent('start').length, 2, 'answers started');
    },
  },
  {
    id: 'told', stage: 3, variant: 'nasty', case: 'sandboxed-tool-iframe', ...PHONE,
    name: 'People are told that part of the answer was left out',
    async run(t) {
      await begin(t);
      await t.tick(4000);
      const copy = region(t).cloneNode(true);
      copy.querySelectorAll('table').forEach((table) => table.remove());
      t.ok(LEFT_OUT.test(copy.textContent), 'the screen says, outside the table, that something was left out', { expected: 'for example "Part of this answer could not be shown"', actual: 'nothing like that' });
    },
  },
  {
    id: 'keeps-up', stage: 3, variant: 'nasty', case: 'streaming-tokens-ui-buffer', ...PHONE,
    name: 'However fast the messages come, the screen changes at most once a frame',
    async run(t) {
      let frames = 0;
      const beat = () => {
        frames += 1;
        requestAnimationFrame(beat);
      };
      requestAnimationFrame(beat);
      let changes = 0;
      new MutationObserver(() => { changes += 1; }).observe(region(t), { subtree: true, childList: true, characterData: true, attributes: true });
      await begin(t);
      await t.tick(4000);
      t.ok(changes <= frames + 10, 'times the screen changed', { expected: `at most ${frames + 10}, one a frame`, actual: String(changes) });
    },
  },
  {
    id: 'keeps-typing', stage: 4, variant: 'good', case: 'key-prop-identity', ...PHONE,
    name: 'An update from the assistant keeps what someone picked, typed, and where their cursor is',
    async run(t) {
      await begin(t);
      await t.tick(2400);
      const size = sizeField(t);
      const options = optionsIn(t, size);
      await choose(t, 'Size', 'M');
      const box = t.get('textbox', 'Your height in cm');
      await t.type(box, '18');
      box.setSelectionRange(1, 1);
      const taken = [];
      const watch = new MutationObserver((records) => taken.push(...records));
      watch.observe(region(t), { subtree: true, childList: true });
      await t.tick(400);
      taken.push(...watch.takeRecords());
      const lost = taken.flatMap((r) => [...r.removedNodes]).filter((n) => n === box || n === size || n.contains?.(box) || n.contains?.(size));
      t.equal(lost.length, 0, 'times a field was taken out of the page while in use');
      t.ok(t.get('textbox', 'Your height in cm') === box && sizeField(t) === size, 'both fields are the same elements', { expected: 'the same', actual: 'new ones' });
      t.ok(document.activeElement === box, 'focus is still in the height field', { expected: 'Your height in cm', actual: t.name(document.activeElement) || document.activeElement.localName });
      t.equal([box.value, box.selectionStart], ['18', 1], 'the height typed, and the cursor between 1 and 8');
      t.equal([valueOf(t, size), optionsIn(t, size) - options], ['M', 1], 'the size picked, and the options added');
    },
  },
  {
    id: 'book-once', stage: 4, variant: 'good', case: 'idempotency-retry', ...PHONE,
    name: 'Pressing Book twice sends one booking, with the size, and the reply shows',
    async run(t) {
      await begin(t);
      await t.tick(3600);
      await choose(t, 'Size', 'M');
      const book = t.get('button', /^Book a fitting/);
      await t.click(book);
      await t.click(book);
      await t.tick(1500);
      const sent = t.agent('send');
      t.equal(sent.length, 1, 'actions sent');
      t.equal([sent[0].body?.action, sent[0].body?.fields?.size], ['book', 'M'], 'the action and the size sent');
      t.ok(shown(t).includes('Booked: Saturday at 10:00.'), 'the reply is on the screen', { expected: 'Booked: Saturday at 10:00.', actual: shown(t).slice(-80) });
    },
  },
  {
    id: 'fallback', stage: 5, variant: 'newer', case: 'design-system-major-version', ...PHONE,
    name: 'A newer part this page does not know shows its fallback in its place',
    async run(t) {
      await begin(t);
      await t.tick(2000);
      const text = shown(t);
      const at = ['Find the shop', '12 Mill Lane', 'Open until 6pm'].map((words) => text.indexOf(words));
      t.ok(at.every((i) => i >= 0) && at[0] < at[1] && at[1] < at[2], 'the address stands where the map would be', { expected: 'Find the shop, 12 Mill Lane…, Open until 6pm…', actual: text.slice(0, 120) || '(nothing)' });
      t.equal(LEFT_OUT.test(text), false, 'the screen says something is missing');
    },
  },
  {
    id: 'stuck', stage: 5, variant: 'stuck', case: 'fake-loading-progress', ...PHONE,
    name: 'An answer that stops arriving says so after 5 seconds, and what came still works',
    async run(t) {
      await begin(t);
      await t.tick(3000);
      t.equal(STUCK.test(t.text(document.body)), false, 'a warning while parts are still arriving');
      await t.tick(5000);
      t.ok(STUCK.test(t.text(document.body)), 'the page says the screen is not finished', { expected: 'for example "This screen is not finished"', actual: 'nothing like that' });
      await choose(t, 'Size', 'M');
      t.equal(valueOf(t, sizeField(t)), 'M', 'the size picked after it stopped');
    },
  },
  {
    id: 'rules', stage: 5, ...PHONE,
    name: 'The rules both teams follow are written down, in 150 words or fewer',
    async run(t) {
      const rules = t.file('rules.md');
      const words = rules.split(/\s+/).filter(Boolean).length;
      const parts = ['Versions', 'New types', 'Changing a type', 'Removing a type', 'Actions'];
      const empty = parts.filter((part) => !new RegExp(`^${part}:[ \\t]*\\S`, 'mi').test(rules));
      t.equal(empty, [], 'parts with nothing written after them');
      t.ok(words <= 150, 'the rules are 150 words or fewer', { expected: 'at most 150', actual: String(words) });
    },
  },
];
