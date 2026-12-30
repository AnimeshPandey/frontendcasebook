const button = () => document.querySelector('button');
const bar = () => document.querySelector('progress');
const said = () => [...document.querySelectorAll('[role="status"], [role="alert"]')].map((el) => el.textContent.trim()).join('');
// A page may ask the server where it stands as soon as it opens, so the first press waits for that.
const opened = (t) => t.tick(500);
const go = async (t, ms = 30_000) => {
  await opened(t);
  await t.click(button());
  await t.tick(ms);
};

export default [
  {
    id: 'asks-first', stage: 1,
    async run(t) {
      await go(t);
      t.equal(window.__server.sent[0], 2, 'the index of the first part sent');
    },
  },
  {
    id: 'one-at-a-time', stage: 1,
    async run(t) {
      await go(t);
      t.equal(window.__server.most, 1, 'most parts on their way at once');
      t.equal(window.__server.outOfOrder, [], 'parts sent out of order');
      t.ok(window.__server.received > 2, 'at least one part arrived');
    },
  },
  {
    id: 'finishes', stage: 1,
    async run(t) {
      await go(t);
      t.equal(window.__server.received, 6, 'parts the server holds');
    },
  },
  {
    id: 'no-twice', stage: 1,
    async run(t) {
      await go(t);
      t.equal(window.__server.repeated, [], 'stored parts sent again');
      t.equal(window.__server.received, 6, 'parts the server holds');
    },
  },
  {
    id: 'progress', stage: 1,
    async run(t) {
      await opened(t);
      await t.click(button());
      await t.tick(450);
      t.equal(bar().value, 2, 'the bar once the server has been asked');
      await t.tick(500);
      const midway = said();
      await t.tick(30_000);
      t.equal(bar().value, 6, 'the bar at the end');
      t.ok(said() !== midway && /uploaded|done|complete|finished|success|all (6|six)/i.test(said()), 'a message that it has finished, once it has', { actual: said() || 'nothing' });
    },
  },
  {
    id: 'once', stage: 1,
    async run(t) {
      await opened(t);
      await t.click(button());
      await t.tick(50);
      await go(t);
      t.equal(window.__server.repeated, [], 'stored parts sent again');
      t.equal(window.__server.most, 1, 'most parts on their way at once');
      t.equal(window.__server.received, 6, 'parts the server holds');
    },
  },
];
