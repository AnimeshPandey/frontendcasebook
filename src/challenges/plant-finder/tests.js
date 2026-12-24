const BOX = 'Find a plant';
// Before stage 3 a plain list is fine, so options and list items both count.
const shown = (t) => {
  const options = t.all('option');
  return options.length ? options : t.all('listitem');
};
const names = (t) => shown(t).map(t.text);
const field = (t) => t.all('combobox', BOX)[0] ?? t.get('textbox', BOX);
const page = () => document.body.textContent.replace(/\s+/g, ' ');
const looking = () => /looking/i.test(page());
const request = (t, text) => t.requests().find((r) => r.path === `/plants?q=${text}`);

export default [
  {
    id: 'late-reply', stage: 1, case: 'fetch-race-abort',
    name: 'A late reply never replaces a newer one',
    async run(t) {
      await t.type(field(t), 'ro');
      await t.tick(250);
      await t.type(field(t), 'se');
      await t.tick(1200);
      t.equal(names(t), ['Rose', 'Rosemary'], 'the plants on screen');
    },
  },
  {
    id: 'one-ask', stage: 1, case: 'debounce-vs-throttle-search',
    name: 'Typing a word asks once, not once a letter',
    async run(t) {
      await t.type(field(t), 'rose', { gap: 50 });
      await t.tick(500);
      t.equal(t.requests('/plants').length, 1, 'how many searches were sent');
    },
  },
  {
    id: 'emptied', stage: 1,
    name: 'Clearing the box while a search runs leaves no list',
    async run(t) {
      await t.type(field(t), 'fig');
      await t.tick(300);
      await t.clear(field(t));
      await t.tick(2000);
      t.equal(names(t), [], 'the plants on screen');
    },
  },
  {
    id: 'as-given', stage: 1, case: 'prompt-injection-xss',
    name: 'A name with angle brackets shows exactly as given',
    async run(t) {
      await t.type(field(t), 'sed');
      await t.tick(400);
      t.equal(names(t), ['Sedum <b>Matrona</b>'], 'the plants on screen');
    },
  },
  {
    id: 'no-flicker', stage: 2, guard: true,
    name: 'A quick reply never flashes "Looking…"',
    async run(t) {
      await t.type(field(t), 'rose');
      let seen = false;
      for (let at = 0; at < 600; at += 20) {
        await t.tick(20);
        seen ||= looking();
      }
      t.ok(!seen, '"Looking…" stayed away', { expected: 'never shown', actual: 'shown' });
    },
  },
  {
    id: 'slow', stage: 2,
    name: 'A slow search says it is looking',
    async run(t) {
      await t.type(field(t), 'fig');
      await t.tick(600);
      t.ok(looking(), '"Looking…" is on the page', { expected: 'Looking…', actual: page().trim().slice(0, 80) || '(nothing)' });
    },
  },
  {
    id: 'none', stage: 2,
    name: 'When nothing matches, it says so and names the search',
    async run(t) {
      await t.type(field(t), 'zzz');
      await t.tick(500);
      t.ok(page().includes('zzz'), 'the page names the search', { expected: 'a message with zzz in it', actual: page().trim().slice(0, 80) || '(nothing)' });
    },
  },
  {
    id: 'again', stage: 2,
    name: 'A failed search can be tried again',
    async run(t) {
      await t.type(field(t), 'fern');
      await t.tick(600);
      await t.click(t.get('button', /try again/i));
      await t.tick(400);
      t.equal(names(t), ['Lady fern', 'Tree fern'], 'the plants on screen');
      t.equal(t.all('button', /try again/i).length, 0, 'Try again buttons left');
    },
  },
  {
    id: 'keys', stage: 3, case: 'command-palette-keyboard',
    name: 'Down, Down, Enter picks the second plant and shows its price',
    async run(t) {
      await t.type(field(t), 'rose');
      await t.tick(500);
      await t.press('ArrowDown');
      await t.press('ArrowDown');
      await t.press('Enter');
      t.equal(t.look(field(t)).value, 'Rosemary', 'what the box reads');
      t.ok(page().includes('4.50'), 'the price is on the page', { expected: '£4.50', actual: page().trim().slice(0, 80) });
      t.ok(document.activeElement === field(t), 'focus is still in the box', { expected: 'in the box', actual: document.activeElement?.localName ?? 'nowhere' });
    },
  },
  {
    id: 'named', stage: 3,
    name: 'A screen reader hears which plant is highlighted',
    async run(t) {
      await t.type(field(t), 'rose');
      await t.tick(500);
      await t.press('ArrowDown');
      const combobox = t.get('combobox', BOX);
      t.equal(combobox.getAttribute('aria-expanded'), 'true', 'aria-expanded on the box');
      const first = t.all('option')[0];
      t.equal(combobox.getAttribute('aria-activedescendant'), first?.id ?? '(no option)', "the box's active descendant");
      t.equal(t.name(first), 'Rose', 'the highlighted option');
    },
  },
  {
    id: 'two-escapes', stage: 3,
    name: 'Escape closes the list, and a second Escape clears the box',
    async run(t) {
      await t.type(field(t), 'rose');
      await t.tick(500);
      await t.press('Escape');
      t.equal(names(t), [], 'the plants on screen after one Escape');
      t.equal(field(t).value, 'rose', 'what the box reads after one Escape');
      await t.press('Escape');
      t.equal(field(t).value, '', 'what the box reads after two');
    },
  },
  {
    id: 'counted', stage: 3, case: 'aria-live-polite-errors',
    name: 'A screen reader hears how many plants were found, once',
    async run(t) {
      await t.type(field(t), 'rose', { gap: 50 });
      await t.tick(500);
      const heard = t.said().filter((words) => /plant/i.test(words));
      t.equal(heard.length, 1, 'how many times a count was announced');
      t.ok(/\b2\b/.test(heard[0]), 'the count is right', { expected: '2 plants', actual: heard[0] });
    },
  },
  {
    id: 'remembered', stage: 4, case: 'stale-while-revalidate',
    name: 'A search already answered shows at once, without asking again',
    async run(t) {
      await t.type(field(t), 'rose');
      await t.tick(500);
      await t.clear(field(t));
      await t.tick(300);
      await t.type(field(t), 'rose');
      t.equal(names(t), ['Rose', 'Rosemary'], 'the plants on screen at once');
      t.equal(t.requests('/plants').length, 1, 'how many searches were sent');
    },
  },
  {
    id: 'dropped', stage: 4, case: 'abort-controller-ghost-updates',
    name: 'A search nobody needs any more is cancelled',
    async run(t) {
      await t.type(field(t), 'ro');
      await t.tick(250);
      await t.type(field(t), 'se');
      await t.tick(250);
      t.equal(request(t, 'ro')?.aborted ?? 'never sent', true, 'whether the search for "ro" was cancelled');
    },
  },
  {
    id: 'not-the-error', stage: 4, guard: true,
    name: 'A failure is never remembered',
    async run(t) {
      await t.type(field(t), 'fern');
      await t.tick(600);
      await t.clear(field(t));
      await t.tick(300);
      await t.type(field(t), 'fern');
      await t.tick(800);
      t.equal(t.requests('/plants?q=fern').length, 2, 'how many times fern was searched');
      t.equal(names(t), ['Lady fern', 'Tree fern'], 'the plants on screen');
    },
  },
  {
    id: 'same-plant', stage: 5,
    name: 'The plant pressed is the plant picked, even if the list changes under the finger',
    async run(t) {
      await t.type(field(t), 'ro');
      await t.tick(1200);
      await t.type(field(t), 's');
      const rose = shown(t).find((el) => t.text(el) === 'Rose');
      if (!rose) t.fail('Rose is in the list for "ro"', 'Rose', names(t));
      const release = await t.hold(rose);
      await t.tick(700);
      await release();
      await t.tick(100);
      t.equal(field(t).value, 'Rose', 'what the box reads');
    },
  },
];
