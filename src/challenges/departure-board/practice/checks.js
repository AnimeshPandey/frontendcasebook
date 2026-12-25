const digit = () => document.querySelector('[data-now]');
const shows = (el) => el.textContent.trim();
// The test clock holds every animation paused, so ask it what is moving.
const folding = (t, el) => t.moving().filter((target) => target === el).length;

export default [
  {
    id: 'same',
    name: 'Showing the value already there moves nothing',
    async run(t) {
      const el = t.look(digit());
      window.sign.show(el, el.dataset.now);
      await t.tick(16);
      t.equal(folding(t, el), 0, 'folds running');
    },
  },
  {
    id: 'waits',
    name: 'The old value stays until its fold ends',
    async run(t) {
      const el = t.look(digit());
      const old = shows(el);
      window.sign.show(el, '4');
      await t.tick(100);
      t.equal(shows(el), old, 'what it shows 100 ms after the change');
    },
  },
  {
    id: 'lands',
    name: 'The new value is there once the fold ends',
    async run(t) {
      const el = t.look(digit());
      window.sign.show(el, '4');
      await t.tick(500);
      t.equal(shows(el), '4', 'what it shows 500 ms after the change');
    },
  },
  {
    id: 'overlap',
    name: 'A change mid-fold ends on the last value, and the one between never shows',
    async run(t) {
      const el = t.look(digit());
      window.sign.show(el, '4');
      await t.tick(150);
      window.sign.show(el, '5');
      const seen = [];
      for (let ms = 0; ms < 600; ms += 16) {
        await t.tick(16);
        if (!seen.includes(shows(el))) seen.push(shows(el));
      }
      t.ok(!seen.includes('4'), 'whether 4 ever showed', { expected: 'never', actual: `it showed, then ${shows(el)}` });
      t.equal(shows(el), '5', 'what it shows at the end');
    },
  },
  {
    id: 'oneAtATime',
    name: 'Two changes in a row leave one fold running',
    async run(t) {
      const el = t.look(digit());
      window.sign.show(el, '4');
      window.sign.show(el, '5');
      await t.tick(16);
      t.equal(folding(t, el), 1, 'folds running');
    },
  },
  {
    id: 'onlyChanged',
    name: 'Only the digits that change move',
    async run(t) {
      const sign = t.look(document.querySelector('[data-sign]'));
      const moving = () => [...sign.children].filter((d) => folding(t, d)).length;
      window.sign.showTicket(sign, 199);
      await t.tick(16);
      t.equal(moving(), 1, 'digits moving from 0198 to 0199');
      await t.tick(500);
      window.sign.showTicket(sign, 200);
      await t.tick(16);
      t.equal(moving(), 3, 'digits moving from 0199 to 0200');
      await t.tick(500);
      t.equal(shows(sign).replace(/\s/g, ''), '0200', 'what the sign reads');
    },
  },
];
