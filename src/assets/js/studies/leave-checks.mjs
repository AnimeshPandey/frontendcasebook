export const load = (code) => new Function(`${code}\nreturn accountStatus;`)();

const KEYS = ['state', 'premium', 'nextCharge', 'undoUntil', 'cancelInStore'];

const check = (name, cases) => ({
  name,
  passes(status) {
    try {
      return cases.every(([account, now, want]) => {
        const before = JSON.stringify(account);
        const got = status(account, now);
        return JSON.stringify(account) === before && Object.entries(want).every(([k, v]) => KEYS.includes(k) && (got[k] ?? null) === v);
      });
    } catch {
      return false;
    }
  },
});

const own = (more) => ({ billing: 'own', paidUntil: 30, ...more });
const store = (more) => ({ billing: 'store', paidUntil: 30, ...more });

export const checks = [
  check('Cancelling keeps what was paid for, and stops the next charge', [
    [own({ cancelledAt: 10 }), 10, { state: 'active', premium: true, nextCharge: null, cancelInStore: false }],
    [own({ cancelledAt: 10 }), 29, { premium: true, nextCharge: null }],
    [own({ cancelledAt: 10 }), 30, { state: 'active', premium: false }],
    [store({ cancelledAt: 10 }), 20, { premium: true, nextCharge: null, cancelInStore: false }],
    [own({ cancelledAt: 0 }), 5, { nextCharge: null }],
    [store({ cancelledAt: 0 }), 5, { nextCharge: null, cancelInStore: false }],
  ]),
  check('A plan that was not cancelled shows the date it charges again', [
    [own({}), 1, { state: 'active', premium: true, nextCharge: 30, undoUntil: null, cancelInStore: false }],
    [store({}), 1, { premium: true, nextCharge: 30, cancelInStore: true }],
    [own({ paidUntil: 61 }), 45, { premium: true, nextCharge: 61 }],
    [own({}), 30, { premium: false, nextCharge: 30 }],
    [store({}), 40, { nextCharge: 30, cancelInStore: true }],
  ]),
  check('A delete request can be undone for seven days', [
    [own({ deleteAskedAt: 10 }), 10, { state: 'closing', premium: true, undoUntil: 17 }],
    [own({ deleteAskedAt: 10 }), 16, { state: 'closing', undoUntil: 17 }],
    [own({ deleteAskedAt: 10 }), 17, { state: 'erasing', premium: false, undoUntil: null }],
    [own({ deleteAskedAt: 0 }), 3, { state: 'closing', undoUntil: 7 }],
    [own({ deleteAskedAt: 28 }), 31, { state: 'closing', premium: false, undoUntil: 35 }],
  ]),
  check('It says "erased" only once the server has erased it', [
    [own({ deleteAskedAt: 10 }), 400, { state: 'erasing', premium: false }],
    [own({ deleteAskedAt: 10, erasedAt: 25 }), 24, { state: 'erasing' }],
    [own({ deleteAskedAt: 10, erasedAt: 25 }), 25, { state: 'erased', premium: false, undoUntil: null }],
    [own({ deleteAskedAt: 10, erasedAt: 12 }), 13, { state: 'erased', premium: false, undoUntil: null }],
  ]),
  check('Where you bill, asking to delete stops the charge', [
    [own({ deleteAskedAt: 10 }), 11, { state: 'closing', nextCharge: null, cancelInStore: false }],
    [own({ deleteAskedAt: 10 }), 400, { state: 'erasing', nextCharge: null }],
    [own({ deleteAskedAt: 10, erasedAt: 25 }), 40, { nextCharge: null }],
  ]),
  check('Where an app store bills, it does not, and the status says to cancel there', [
    [store({ deleteAskedAt: 10 }), 11, { state: 'closing', nextCharge: 30, cancelInStore: true }],
    [store({ deleteAskedAt: 10 }), 20, { state: 'erasing', nextCharge: 30, cancelInStore: true }],
    [store({ deleteAskedAt: 10, erasedAt: 25 }), 26, { state: 'erased', nextCharge: 30, cancelInStore: true }],
    [store({ deleteAskedAt: 10, cancelledAt: 9 }), 11, { nextCharge: null, cancelInStore: false }],
  ]),
];
