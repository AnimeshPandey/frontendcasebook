// Sleep: the date moves on and none of the page's timers run. performance.now() stays put,
// as it does during sleep in browsers outside Windows.
const sleep = (ms) => {
  const Before = window.Date;
  window.Date = class extends Before {
    constructor(...args) { if (args.length) super(...args); else super(Before.now() + ms); }
    static now() { return Before.now() + ms; }
  };
};
// A button that has gone cannot be pressed a second time.
const again = async (t, el) => { if (el.isConnected && el.checkVisibility()) await t.click(el); };
const hold = (t) => t.click(t.get('button', 'Hold seat'));
const confirm = () => document.querySelector('#confirm');
const usable = () => {
  const button = confirm();
  return Boolean(button) && !button.disabled && button.getAttribute('aria-disabled') !== 'true' && button.checkVisibility();
};
// What the page is saying, with the numbers blanked so that a countdown is not news.
const lines = () => [...document.querySelectorAll('#left, [role="status"], [role="alert"]')]
  .map((el) => el.textContent.trim().replace(/\d+/g, '#')).filter(Boolean);
const news = (before) => lines().filter((line) => !before.includes(line)).join(' ');
const OVER = /expired|ran out|run out|timed out|time is up|time[’']s up|ended|lapsed|released|no longer|too late|gone/i;
const YOURS = /yours|confirmed|booked|bought|reserved|complete|paid|purchased|success|secured/i;
const says = (t, pattern, before, what) => t.ok(pattern.test(news(before)), what, { actual: news(before) || 'nothing new' });
// The number of seconds on show: "1:35", "1 min 35 s", "95 seconds" or just "95".
const shown = () => {
  const text = document.querySelector('#left').textContent;
  const clock = /(\d+):(\d\d)/.exec(text) ?? /(\d+)\s*m(?:in(?:ute)?s?)?\.?\s*(?:and\s+|,\s*)?(\d+)\s*s/i.exec(text);
  if (clock) return Number(clock[1]) * 60 + Number(clock[2]);
  const seconds = /(\d+)\s*(?:more\s+)?s(?:ec(?:ond)?s?)?\b/i.exec(text) ?? /(\d+)/.exec(text);
  return Number(seconds?.[1] ?? NaN);
};
const near = (t, expected, what) => t.ok(Math.abs(shown() - expected) <= 1, what, { expected: `${expected} seconds`, actual: document.querySelector('#left').textContent.trim() || 'nothing' });

export default [
  {
    id: 'left', stage: 1,
    async run(t) {
      await hold(t);
      await t.tick(10_200);
      near(t, 110, 'time left after ten seconds');
    },
  },
  {
    id: 'asleep', stage: 1,
    async run(t) {
      await hold(t);
      await t.tick(1200);
      sleep(60_000);
      await t.tick(1100);
      near(t, 58, 'time left after a minute asleep');
      const before = lines();
      sleep(120_000);
      await t.tick(1100);
      says(t, OVER, before, 'a message that the hold has expired, after sleeping past it');
      t.ok(!usable(), 'Confirm cannot be used after sleeping past the deadline');
    },
  },
  {
    id: 'expires', stage: 1,
    async run(t) {
      await hold(t);
      await t.tick(10_000);
      t.ok(usable(), 'Confirm can be used while there is time');
      const before = lines();
      await t.tick(112_000);
      says(t, OVER, before, 'a message that the hold has expired');
      t.ok(!usable(), 'Confirm cannot be used');
      const button = confirm();
      if (button?.checkVisibility()) await t.click(button);
      t.equal(t.requests('/hold/confirm').length, 0, 'confirmations sent after it expired');
    },
  },
  {
    id: 'confirm-once', stage: 1,
    async run(t) {
      await hold(t);
      await t.tick(1000);
      const before = lines();
      const button = confirm();
      await t.click(button);
      await again(t, button);
      await t.tick(2000);
      t.equal(t.requests('/hold/confirm').length, 1, 'confirmations sent');
      says(t, YOURS, before, 'a message that the seat is yours');
    },
  },
  {
    id: 'refused', stage: 1,
    async run(t) {
      await hold(t);
      await t.tick(1000);
      window.__server.gone = true;
      const before = lines();
      await t.click(confirm());
      await t.tick(2000);
      says(t, OVER, before, 'a message that the hold has gone');
    },
  },
];
