import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
// print: the browser fingerprint. days: account age. cards: cards tried today. proves: can confirm with the bank.
export const ORDERS = [
  { who: 'Nadia, customer for 3 years', print: 'a81f', days: 1100, cards: 1, newAddress: false, amount: 60, proves: true },
  { who: 'Leo, on a school laptop', print: 'c3d0', days: 200, cards: 1, newAddress: false, amount: 25, proves: true },
  { who: "Mia, on her school's other laptop", print: 'c3d0', days: 90, cards: 1, newAddress: false, amount: 30, proves: true },
  { who: 'Omar, first order, a present for his sister', print: '77be', days: 0, cards: 1, newAddress: true, amount: 220, proves: true },
  { who: 'Ines, who cleared her cookies', print: '5e12', days: 400, cards: 2, newAddress: false, amount: 45, proves: true },
  { who: 'A thief with 4 stolen cards', print: 'f001', days: 0, cards: 4, newAddress: true, amount: 380, proves: false, fraud: true },
  { who: 'The same thief, in a tool that fakes a new browser', print: 'f002', days: 0, cards: 5, newAddress: true, amount: 410, proves: false, fraud: true },
  { who: "A thief with a stolen account, and its owner's phone", print: 'f003', days: 700, cards: 1, newAddress: true, amount: 350, proves: true, fraud: true },
];
const SEEN = new Set(['f001']);

export function byFingerprint(orders) {
  const owners = new Map();
  for (const o of orders) owners.set(o.print, (owners.get(o.print) || 0) + 1);
  return orders.map((o) => (owners.get(o.print) > 1 || SEEN.has(o.print) ? { result: 'blocked', why: `fingerprint ${o.print} belongs to another account too` } : { result: 'accepted', why: `fingerprint ${o.print} is new` }));
}
export function reasons(o) {
  const r = [];
  if (o.days < 7) r.push('new account');
  if (o.cards >= 3) r.push(`${o.cards} cards today`);
  if (o.newAddress && o.amount >= 200) r.push('large order to a new address');
  return r;
}
export function bySignals(orders) {
  return orders.map((o) => {
    const r = reasons(o);
    if (!r.length) return { result: 'accepted', why: 'nothing unusual', asked: false };
    return { result: o.proves ? 'accepted' : 'blocked', why: `${r.join(', ')}; asked to confirm with the bank and ${o.proves ? 'did' : "couldn't"}`, asked: true };
  });
}
export function tally(orders, results) {
  const n = (f) => orders.filter((o, i) => f(o, results[i])).length;
  return { fraudThrough: n((o, r) => o.fraud && r.result === 'accepted'), fraud: n((o) => o.fraud), honestBlocked: n((o, r) => !o.fraud && r.result === 'blocked'), honest: n((o) => !o.fraud), honestAsked: n((o, r) => !o.fraud && r.asked) };
}

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">Eight orders arrive: five from real customers and three from thieves. ${fixed ? 'The shop looks at what it knows from the order itself, and asks the bank to confirm when something is unusual.' : 'The shop reads dozens of browser properties, turns them into an id, and blocks any id it has seen on another account.'}</p>
    <button type="button" data-run style="${BTN}font-weight:600;margin-top:8px;">Take the orders</button>
    <div data-out role="status" style="margin-top:8px;font-size:13px;line-height:1.5;"></div>`;
  vp.querySelector('[data-run]').addEventListener('click', () => {
    const results = fixed ? bySignals(ORDERS) : byFingerprint(ORDERS);
    const t = tally(ORDERS, results);
    const good = (o, r) => (r.result === 'accepted') !== Boolean(o.fraud);
    vp.querySelector('[data-out]').innerHTML = `
      <ul style="list-style:none;margin:0;padding:0;">${ORDERS.map((o, i) => `<li style="padding:6px 0;border-top:1px solid var(--casebook-border);">${o.who}, $${o.amount}: <strong style="color:${good(o, results[i]) ? OK : BAD};">${results[i].result}</strong><br><span style="font-size:12px;color:var(--casebook-ink-muted);">${results[i].why}</span></li>`).join('')}</ul>
      <p style="margin:8px 0 0;"><strong style="color:${fixed ? OK : BAD};">${t.fraudThrough} of ${t.fraud} thieves got through, and ${t.honestBlocked} of ${t.honest} customers were turned away.</strong> ${fixed
        ? `${t.honestAsked} customer had to confirm with the bank. The thief who got through had the owner's phone as well.`
        : 'Two pupils with the same laptop look like one person, and a thief with the right tool looks new every time.'}</p>`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
