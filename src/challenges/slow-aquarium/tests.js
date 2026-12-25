// The tests find fish by the starter's `.fish` class: the brief asks to keep it.
const button = (t, name) => t.get('button', name);
const fishes = () => [...document.querySelectorAll('.fish')];
const tank = () => document.querySelector('#tank');
const places = () => fishes().map((el) => el.getBoundingClientRect().left);
const classified = () => window.__classified ?? 0;
const tally = () => [...(document.querySelector('#report')?.textContent ?? '').matchAll(/[🐟🐠🐡]\s*(\d+)/gu)].reduce((sum, [, n]) => sum + Number(n), 0);

async function add(t, n) {
  for (let i = 0; i < n / 10; i++) await t.click(button(t, /^Add 10 fish/));
}

// Counts until the report changes or two seconds of frames pass.
async function finish(t) {
  for (let i = 0; i < 125 && t.all('button', /^Cancel/).length; i++) await t.tick(16);
}

export default [
  {
    id: 'nothing-left', stage: 1, case: 'event-delegation-one-listener',
    name: 'Adding and removing fish leaves nothing running',
    async run(t) {
      const before = t.count();
      for (let i = 0; i < 5; i++) {
        await t.click(button(t, /^Add 10 fish/));
        await t.tick(100);
        await t.click(button(t, /^Remove 10 fish/));
        await t.tick(100);
      }
      t.equal(t.count(), before, 'timers, listeners and animation loops still alive');
    },
  },
  {
    id: 'count-right', stage: 1,
    name: 'The count matches the fish in the tank',
    async run(t) {
      await add(t, 30);
      await t.click(button(t, /^Remove 10 fish/));
      await t.click(button(t, /^Remove 10 fish/));
      t.ok(/\b10 fish\b/.test(t.text(document.querySelector('#info'))), 'what the count says', { expected: '10 fish', actual: t.text(document.querySelector('#info')) });
      t.equal(fishes().length, 10, 'fish in the tank');
    },
  },
  {
    id: 'second-remove', stage: 1,
    name: 'A second Remove removes ten more',
    async run(t) {
      await add(t, 20);
      await t.click(button(t, /^Remove 10 fish/));
      await t.click(button(t, /^Remove 10 fish/));
      t.equal(fishes().length, 0, 'fish in the tank');
    },
  },
  {
    id: 'one-loop', stage: 2, case: 'raf-throttle-scroll',
    name: 'Every fish moves in one animation loop',
    async run(t) {
      await add(t, 50);
      await t.tick(100);
      const { frames, intervals } = t.count();
      t.ok(frames <= 1, 'one animation loop at most', { expected: 'at most 1', actual: String(frames) });
      t.equal(intervals, 0, 'repeating timers');
    },
  },
  {
    id: 'few-reads', stage: 2, case: 'css-transition-gpu',
    name: 'Moving the fish does not measure the page every frame',
    async run(t) {
      await add(t, 50);
      await t.tick(32);
      t.reads();
      await t.tick(160);
      const reads = t.reads();
      t.ok(reads <= 1, 'measurements in ten frames', { expected: 'at most 1', actual: String(reads) });
    },
  },
  {
    id: 'still-inside', stage: 2, guard: true,
    name: 'Fish stay inside the tank',
    async run(t) {
      await add(t, 10);
      await t.tick(10000);
      const box = tank().getBoundingClientRect();
      const out = fishes().filter((el) => {
        const r = el.getBoundingClientRect();
        return r.left < box.left - 2 || r.right > box.right + 2;
      });
      t.equal(out.length, 0, 'fish outside the tank');
    },
  },
  {
    id: 'small-bites', stage: 3, case: 'inp-long-tasks',
    name: 'Counting does a little each frame',
    async run(t) {
      await add(t, 200);
      let last = classified();
      await t.click(button(t, /^Count by kind/));
      let most = classified() - last;
      for (let i = 0; i < 40; i++) {
        last = classified();
        await t.tick(16);
        most = Math.max(most, classified() - last);
      }
      t.ok(most <= 10, 'the most fish classified between two frames', { expected: 'at most 10', actual: String(most) });
    },
  },
  {
    id: 'swims-on', stage: 3,
    name: 'Fish keep swimming while the count runs',
    async run(t) {
      await add(t, 200);
      await t.click(button(t, /^Count by kind/));
      t.equal(t.all('button', /^Cancel/).length, 1, 'a Cancel button while counting');
      // A fish turning at the wall can hold still for one frame.
      for (let i = 0; i < 5; i++) {
        const before = places();
        await t.tick(16);
        const moved = places().filter((x, j) => x !== before[j]).length;
        t.ok(moved > before.length / 2, `fish that moved in frame ${i + 1}`, { expected: `more than half of ${before.length}`, actual: `${moved}` });
      }
    },
  },
  {
    id: 'cancel', stage: 3,
    name: 'Cancel stops the count, keeps the last report and keeps focus',
    async run(t) {
      await add(t, 10);
      await t.click(button(t, /^Count by kind/));
      await finish(t);
      const old = t.text(document.querySelector('#report'));
      await add(t, 190);
      button(t, /^Count by kind/).focus();
      await t.press('Enter');
      await t.tick(16 * 8);
      t.equal(t.name(document.activeElement), 'Cancel', 'where focus is while counting');
      await t.press('Enter');
      await t.tick(16);
      const stopped = classified();
      await t.tick(500);
      t.equal(classified() - stopped, 0, 'fish classified after Cancel');
      t.equal(t.text(document.querySelector('#report')), old, 'the report');
    },
  },
  {
    id: 'honest-count', stage: 3,
    name: 'Fish removed during the count are not in it',
    async run(t) {
      await add(t, 30);
      await t.click(button(t, /^Count by kind/));
      await t.tick(16);
      await t.click(button(t, /^Remove 10 fish/));
      await finish(t);
      t.equal(tally(), 20, 'fish in the report');
    },
  },
  {
    id: 'thousand', stage: 4,
    name: 'A thousand fish still move in one loop without measuring',
    async run(t) {
      await add(t, 1000);
      await t.tick(32);
      t.reads();
      await t.tick(160);
      const reads = t.reads();
      const { frames, intervals } = t.count();
      t.ok(frames <= 1 && intervals === 0, 'loops and repeating timers', { expected: 'at most 1 loop, no timers', actual: `${frames} loops, ${intervals} timers` });
      t.ok(reads <= 1, 'measurements in ten frames', { expected: 'at most 1', actual: String(reads) });
    },
  },
  {
    id: 'night', stage: 4,
    name: 'Nothing runs while nobody can see the page',
    async run(t) {
      await add(t, 10);
      await t.tick(100);
      await t.hide();
      const before = places();
      await t.tick(1000);
      const { frames, intervals } = t.count();
      t.ok(frames === 0 && intervals === 0, 'loops and repeating timers while hidden', { expected: 'none', actual: `${frames} loops, ${intervals} timers` });
      t.equal(places(), before, 'fish positions while hidden');
      await t.show();
    },
  },
  {
    id: 'no-jump', stage: 4, guard: true,
    name: 'After a night away, fish carry on without a jump',
    async run(t) {
      await add(t, 10);
      await t.tick(100);
      await t.hide();
      await t.tick(60000);
      const before = places();
      await t.show();
      await t.tick(16);
      const most = Math.max(...places().map((x, i) => Math.abs(x - before[i])));
      t.ok(most <= 5, 'the furthest a fish moved in the first frame back', { expected: 'at most 5 px', actual: `${Math.round(most)} px` });
    },
  },
  {
    id: 'still-water', stage: 4, reduced: true,
    name: 'With reduced motion, fish stay still and the count still works',
    async run(t) {
      await add(t, 10);
      const before = places();
      await t.tick(1000);
      t.equal(places(), before, 'fish positions');
      await t.click(button(t, /^Count by kind/));
      await finish(t);
      t.equal(tally(), 10, 'fish in the report');
    },
  },
  {
    id: 'incident-note', stage: 5, case: 'playwright-trace-debug',
    name: 'The incident note answers all five questions in 150 words or fewer',
    async run(t) {
      const note = t.file('note.md');
      const words = note.split(/\s+/).filter(Boolean).length;
      const parts = ['What people saw', 'The cause', 'How it was proved', 'The fix', 'What would have caught it'];
      const empty = parts.filter((part) => !new RegExp(`^${part}:[ \\t]*\\S`, 'mi').test(note));
      t.equal(empty, [], 'parts with nothing written after them');
      t.ok(words <= 150, 'the note is 150 words or fewer', { expected: 'at most 150', actual: String(words) });
    },
  },
];
