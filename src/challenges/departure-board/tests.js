const TO = 1;
const PLATFORM = 2;
const STATUS = 3;

const rows = (t) => t.all('row').filter((row) => !row.querySelector('th'));
const place = (t, word) => rows(t).findIndex((row) => row.textContent.replace(/\s+/g, '').toLowerCase().includes(word.toLowerCase()));
const train = (t, word) => {
  const row = rows(t)[place(t, word)];
  if (!row) t.fail(`The ${word} train is on the board`, 'a row for it', 'no row');
  return t.look(row);
};
const cell = (t, word, column) => {
  const found = train(t, word).cells[column];
  if (!found) t.fail(`The ${word} row has a cell in each column`, '4 cells', `${train(t, word).cells.length}`);
  return t.look(found);
};
const flaps = (el) => [...el.querySelectorAll('[data-flap]')];
// Two halves showing the same letter count as that letter.
const letter = (flap) => [...new Set(flap.textContent.trim())].join('') || ' ';
const letters = (t, word, column) => flaps(cell(t, word, column)).map(letter);
const reads = (t, word, column) => letters(t, word, column).join('');

export default [
  {
    id: 'flap-count', stage: 1,
    name: 'Every train has a row of 31 flaps',
    async run(t) {
      await t.tick(2000);
      t.equal(rows(t).map((row) => flaps(t.look(row)).length), [31, 31, 31, 31, 31, 31], 'the flaps in each row');
    },
  },
  {
    id: 'plain-text', stage: 1, case: 'prompt-injection-xss',
    name: 'A name with < in it is shown as typed',
    async run(t) {
      await t.tick(2000);
      t.equal(document.querySelectorAll('via').length, 0, 'how many <via> tags the name made');
      t.equal(reads(t, 'Hull', TO).slice(0, 9), 'HULL <VIA', 'the start of the Hull train');
    },
  },
  {
    id: 'only-changed', stage: 2, case: 'css-transition-gpu',
    name: 'Only the letter that changed turns over',
    async run(t) {
      await t.tick(3000);
      await t.tick(20);
      train(t, 'Leeds');
      const turning = new Set(t.moving().map((el) => el.closest('[data-flap]')).filter(Boolean));
      t.equal(turning.size, 1, 'how many flaps are turning');
    },
  },
  {
    id: 'not-early', stage: 2,
    name: 'The new letter does not show before its flap turns',
    async run(t) {
      await t.tick(3000);
      await t.tick(20);
      const shown = reads(t, 'Leeds', PLATFORM).trim();
      t.ok(shown && shown !== '8', 'what the platform flap shows as the flip starts', { expected: '4', actual: shown || 'no flap' });
    },
  },
  {
    id: 'same-elements', stage: 2,
    name: 'A row that stays is the same row, not a new one',
    async run(t) {
      const row = train(t, 'Leeds');
      await t.tick(4000);
      train(t, 'Leeds');
      t.ok(row.isConnected, 'that the first Leeds row is still on the page', { expected: 'the same row', actual: 'it was replaced' });
    },
  },
  {
    id: 'lands-right', stage: 2,
    name: 'The right letter shows when the flip ends',
    async run(t) {
      await t.tick(4500);
      t.equal(reads(t, 'Leeds', PLATFORM), '8 ', 'the platform of the Leeds train');
    },
  },
  {
    id: 'mid-flip', stage: 3,
    name: 'A change in the middle of a flip ends on the latest news',
    async run(t) {
      await t.tick(6050);
      await t.tick(100);
      await t.tick(1500);
      t.equal(reads(t, 'York', STATUS), 'BOARDING  ', 'the status of the York train');
    },
  },
  {
    id: 'no-old-letter', stage: 3,
    name: 'A flap never goes back to an old letter',
    async run(t) {
      const want = [...'BOARDING  '];
      const settled = new Set();
      await t.tick(6100);
      for (let at = 6100; at < 7500; at += 20) {
        letters(t, 'York', STATUS).forEach((shown, i) => {
          if (shown === want[i]) settled.add(i);
          else if (settled.has(i)) t.fail(`Flap ${i + 1} of the York status, ${(at / 1000).toFixed(2)} seconds in`, want[i], shown);
        });
        await t.tick(20);
      }
      t.equal(reads(t, 'York', STATUS), want.join(''), 'the status of the York train');
    },
  },
  {
    id: 'reduced', stage: 4, case: 'reduced-motion-respect', reduced: true,
    name: 'With reduced motion on, letters change at once',
    async run(t) {
      await t.tick(3010);
      t.equal(reads(t, 'Leeds', PLATFORM), '8 ', 'the platform of the Leeds train');
      t.equal(t.moving().length, 0, 'how many things are moving');
    },
  },
  {
    id: 'one-word', stage: 4,
    name: 'A screen reader hears "Leeds", not five letters',
    async run(t) {
      await t.tick(2000);
      const to = cell(t, 'Leeds', TO);
      t.equal(flaps(to).length, 14, 'the flaps in the Leeds cell');
      t.equal(t.name(to), 'Leeds', 'what a screen reader reads for that cell');
    },
  },
  {
    id: 'one-message', stage: 4,
    name: 'One change is announced once, in a sentence',
    async run(t) {
      await t.tick(2000);
      const before = t.said().length;
      await t.tick(1500);
      const said = t.said().slice(before);
      t.look(document.querySelector('[role=status]') ?? document.body);
      t.equal(said.length, 1, 'how many messages were announced');
      t.ok(/leeds/i.test(said[0]) && /platform 8/i.test(said[0]), 'that it names the train and what changed', { expected: 'Leeds, 09:12, now platform 8.', actual: said[0] });
    },
  },
  {
    id: 'drops', stage: 5, case: 'layout-animation-flip',
    name: 'A cancelled train waits two seconds, then goes to the bottom',
    async run(t) {
      await t.tick(10500);
      t.equal(place(t, 'Bath') + 1, 2, 'the place of the Bath Spa train after 1.5 seconds');
      await t.tick(1500);
      train(t, 'Bath');
      t.equal(place(t, 'Bath') + 1, 6, 'its place after 3 seconds');
    },
  },
  {
    id: 'saved', stage: 5, guard: true,
    name: 'A train that runs again within two seconds stays put',
    async run(t) {
      for (let at = 0; at < 14000; at += 500) {
        await t.tick(500);
        train(t, 'Penrith');
        if (place(t, 'Penrith') > place(t, 'Weston')) t.fail(`The Penrith train, ${(at + 500) / 1000} seconds in`, 'above the Weston train', 'at the bottom');
      }
      t.ok(true, 'that the Penrith train never moved down');
    },
  },
  {
    id: 'cut', stage: 5,
    name: 'A long name is cut on the flaps and read in full',
    async run(t) {
      await t.tick(2000);
      t.equal(reads(t, 'Weston', TO), 'WESTON-SUPER-.', 'the flaps for Weston-super-Mare');
      t.equal(t.name(cell(t, 'Weston', TO)), 'Weston-super-Mare', 'what a screen reader reads for that cell');
    },
  },
];
