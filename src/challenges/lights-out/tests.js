const ROLES = ['button', 'gridcell', 'checkbox', 'switch', 'option'];
const seat = (t, id) => {
  const name = new RegExp(`^Row ${id[0]}, seat ${id.slice(1)}\\b`);
  for (const role of ROLES) {
    const [found] = t.all(role, name);
    if (found) return t.look(found);
  }
  return t.fail(`Looking for seat ${id}`, `something called "Row ${id[0]}, seat ${id.slice(1)}…"`, 'not found');
};
const STATES = ['aria-pressed', 'aria-selected', 'aria-checked'];
const isChosen = (el) => el.checked === true || STATES.some((a) => el.getAttribute(a) === 'true');
const allSeats = (t) => ROLES.flatMap((role) => t.all(role, /^Row [A-H], seat \d+\b/));
const chosen = (t) => allSeats(t).filter(isChosen).map((el) => t.name(el).match(/^Row (\w), seat (\d+)/).slice(1).join(''));
const page = () => document.body.textContent.replace(/\s+/g, ' ');
const hold = (t) => t.get('button', /^Hold/);
const choose = async (t, ...ids) => { for (const id of ids) await t.click(seat(t, id)); };
const news = (t) => t.said().join(' ');

export default [
  {
    id: 'back', stage: 1,
    name: 'Pressing a seat twice gives it back',
    async run(t) {
      await choose(t, 'B2', 'B2');
      t.equal(chosen(t), [], 'the seats chosen');
    },
  },
  {
    id: 'sold-stays', stage: 1,
    name: 'A sold seat cannot be chosen',
    async run(t) {
      await choose(t, 'A1');
      t.equal(chosen(t), [], 'the seats chosen');
    },
  },
  {
    id: 'six', stage: 1,
    name: 'A seventh seat is refused, with a reason',
    async run(t) {
      await choose(t, 'B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7');
      t.equal(chosen(t).length, 6, 'how many seats are chosen');
      t.ok(/\b6\b|six/i.test(page()), 'the page says six is the most', { expected: 'a message about six seats', actual: page().trim().slice(-80) });
    },
  },
  {
    id: 'pounds', stage: 1,
    name: 'The total adds both prices, in pounds and pence',
    async run(t) {
      await choose(t, 'F2', 'G2');
      t.ok(page().includes('£20.00'), 'the total reads £20.00', { expected: '£20.00', actual: (page().match(/£?[\d.]+(?: pounds)?/g) ?? ['(no total)']).join(', ') });
    },
  },
  {
    id: 'one-stop', stage: 2, case: 'focus-visible-not-outline-none',
    name: 'The seat map is one stop for Tab',
    async run(t) {
      await t.press('Tab');
      await t.press('Tab');
      t.equal(t.name(document.activeElement), t.name(hold(t)), 'where focus is after two presses of Tab');
    },
  },
  {
    id: 'move', stage: 2,
    name: 'Arrows and Space choose C7 without a mouse',
    async run(t) {
      seat(t, 'A1').focus();
      await t.press('ArrowDown');
      await t.press('ArrowDown');
      for (let i = 0; i < 6; i++) await t.press('ArrowRight');
      await t.press(' ');
      t.equal(chosen(t), ['C7'], 'the seats chosen');
    },
  },
  {
    id: 'edges', stage: 2,
    name: 'Arrows stop at the edge of the hall',
    async run(t) {
      seat(t, 'A1').focus();
      await t.press('ArrowUp');
      await t.press('ArrowLeft');
      t.equal(t.name(document.activeElement).slice(0, 13), 'Row A, seat 1', 'where focus is');
    },
  },
  {
    id: 'says', stage: 2, case: 'keyboard-trap-escape',
    name: 'Each seat says its row, number, price and whether it is sold',
    async run(t) {
      const free = t.name(seat(t, 'C7'));
      t.ok(free.includes('£8.50'), 'C7 says its price', { expected: 'Row C, seat 7, £8.50', actual: free });
      const taken = seat(t, 'C3');
      t.ok(/sold/i.test(t.name(taken)) || taken.getAttribute('aria-disabled') === 'true', 'C3 says it is sold', { expected: 'sold, or aria-disabled', actual: t.name(taken) });
    },
  },
  {
    id: 'gone', stage: 3, case: 'optimistic-ui-rollback',
    name: 'A chosen seat that sells is taken out, and the page says so',
    async run(t) {
      await choose(t, 'C6', 'C7');
      await t.tick(4000);
      t.equal(chosen(t), ['C7'], 'the seats chosen');
      t.ok(page().includes('£8.50'), 'the total is £8.50', { expected: '£8.50', actual: page().trim().slice(-80) });
      t.equal(t.said().filter((words) => words.includes('C6')).length, 1, 'messages that name C6');
    },
  },
  {
    id: 'focus-kept', stage: 3,
    name: 'Focus stays on a seat that sells',
    async run(t) {
      seat(t, 'C6').focus();
      await t.tick(4000);
      t.equal(t.name(document.activeElement).slice(0, 13), 'Row C, seat 6', 'where focus is');
    },
  },
  {
    id: 'conflict', stage: 3, case: 'optimistic-lock-version',
    name: 'When Hold finds a seat taken, the rest stay chosen',
    async run(t) {
      await choose(t, 'B5', 'B6');
      await t.click(hold(t));
      await t.tick(600);
      t.equal(chosen(t), ['B6'], 'the seats chosen');
      t.ok(news(t).includes('B5'), 'a message names B5', { expected: 'B5 in a message', actual: news(t) || '(nothing said)' });
    },
  },
  {
    id: 'one-hold', stage: 3,
    name: 'Pressing Hold twice sends one request',
    async run(t) {
      await choose(t, 'B1');
      await t.click(hold(t));
      await t.click(hold(t));
      await t.tick(600);
      t.equal(t.requests('/hold').length, 1, 'how many holds were sent');
    },
  },
  {
    id: 'lonely', stage: 4,
    name: 'A choice that leaves one seat alone is stopped at Hold, and says which',
    async run(t) {
      await choose(t, 'D2', 'D3');
      await t.click(hold(t));
      await t.tick(600);
      t.equal(t.requests('/hold').length, 0, 'how many holds were sent');
      t.ok(/D1|D4/.test(page()), 'the page names D1 or D4', { expected: 'D1 or D4', actual: page().trim().slice(-100) });
    },
  },
  {
    id: 'cannot-avoid', stage: 4,
    name: 'A lonely seat nobody could avoid is allowed',
    async run(t) {
      await choose(t, 'E1', 'E2', 'E3');
      await t.click(hold(t));
      await t.tick(600);
      t.equal(t.requests('/hold').length, 1, 'how many holds were sent');
    },
  },
  {
    id: 'big-enough', stage: 5, width: 375,
    name: 'On a phone, every seat is big enough to press and the page does not scroll sideways',
    async run(t) {
      t.equal(allSeats(t).length, 96, 'seats with a name');
      const small = allSeats(t).filter((el) => { const box = el.getBoundingClientRect(); return box.width < 44 || box.height < 44; });
      t.equal(small.length, 0, 'seats smaller than 44 by 44 pixels');
      t.ok(document.documentElement.scrollWidth <= innerWidth, 'the page fits the width', { expected: `${innerWidth} pixels`, actual: `${document.documentElement.scrollWidth} pixels` });
    },
  },
  {
    id: 'not-hidden', stage: 5, width: 375,
    name: 'On a phone, a focused seat never hides under the row letters',
    async run(t) {
      const first = seat(t, 'A1');
      first.focus();
      await t.press('End');
      await t.press('Home');
      const focused = document.activeElement.getBoundingClientRect();
      const letter = [...document.querySelectorAll('*')].find((el) => el.children.length === 0 && el.textContent.trim() === 'A' && el.getBoundingClientRect().width > 0);
      if (!letter) t.fail('Row A has a letter beside it', 'an element reading A', 'none');
      t.ok(focused.left >= t.look(letter).getBoundingClientRect().right - 1, 'A1 is clear of the letter', { expected: 'its left edge right of the letter', actual: `${Math.round(focused.left)} against ${Math.round(letter.getBoundingClientRect().right)}` });
    },
  },
];
