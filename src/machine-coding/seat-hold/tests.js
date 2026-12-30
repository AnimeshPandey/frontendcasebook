// Sleep: time passes on the device and none of the page's timers run.
const sleep = (ms) => {
  const Before = window.Date;
  const uptime = performance.now.bind(performance);
  window.Date = class extends Before {
    constructor(...args) { if (args.length) super(...args); else super(Before.now() + ms); }
    static now() { return Before.now() + ms; }
  };
  performance.now = () => uptime() + ms;
};
// A button that has gone cannot be pressed a second time.
const again = async (t, el) => { if (el.isConnected && el.checkVisibility()) await t.click(el); };
const hold = (t) => t.click(t.get('button', 'Hold seat'));
const confirm = () => document.querySelector('#confirm');
const words = () => document.querySelector('#left').textContent + ' ' + [...document.querySelectorAll('[role="status"], [role="alert"]')].map((el) => el.textContent).join(' ');
// The number of seconds on show, read as "95" or as "1:35".
const shown = () => {
  const text = document.querySelector('#left').textContent;
  const clock = /(\d+):(\d\d)/.exec(text);
  return clock ? Number(clock[1]) * 60 + Number(clock[2]) : Number(/\d+/.exec(text)?.[0] ?? NaN);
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
    },
  },
  {
    id: 'expires', stage: 1,
    async run(t) {
      await hold(t);
      await t.tick(10_000);
      t.ok(!confirm().disabled, 'Confirm can be used while there is time');
      await t.tick(112_000);
      t.ok(/expired|ran out|run out|timed out|time is up/i.test(words()), 'a message that the hold has expired', { actual: words().trim() || 'nothing' });
      t.ok(confirm().disabled || !confirm().checkVisibility(), 'Confirm cannot be used');
    },
  },
  {
    id: 'confirm-once', stage: 1,
    async run(t) {
      await hold(t);
      await t.tick(1000);
      const button = confirm();
      await t.click(button);
      await again(t, button);
      await t.tick(2000);
      t.equal(t.requests('/hold/confirm').length, 1, 'confirmations sent');
      t.ok(/yours|confirmed|booked|bought|reserved/i.test(words()), 'a message that the seat is yours', { actual: words().trim() || 'nothing' });
    },
  },
  {
    id: 'refused', stage: 1,
    async run(t) {
      await hold(t);
      await t.tick(1000);
      window.__server.gone = true;
      await t.click(confirm());
      await t.tick(2000);
      t.ok(/expired|gone|ran out|run out|no longer|timed out/i.test(words()), 'a message that the hold has gone', { actual: words().trim() || 'nothing' });
    },
  },
];
