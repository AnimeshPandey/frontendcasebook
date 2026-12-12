import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const START = 'The fox jumps.';
const WANT = 'The quick cat jumps.';
const ORDERS = 1000;

function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// RGA: each character names the one it was typed after; siblings sort newest first.
export function createRga(replica) {
  const root = { key: 'root', children: [] };
  const nodes = new Map([['root', root]]);
  let clock = 0;
  const visible = () => {
    const out = [];
    const walk = (n) => n.children.forEach((c) => { if (!c.deleted) out.push(c); walk(c); });
    walk(root);
    return out;
  };
  const apply = (op) => {
    if (op.type === 'del') { nodes.get(op.target).deleted = true; return; }
    const key = `${op.id[0]}@${op.id[1]}`;
    if (nodes.has(key)) return;
    clock = Math.max(clock, op.id[0]);
    const node = { key, id: op.id, ch: op.ch, children: [], deleted: false };
    nodes.set(key, node);
    const kids = nodes.get(op.parent).children;
    kids.push(node);
    kids.sort((a, b) => b.id[0] - a.id[0] || b.id[1] - a.id[1]);
  };
  return {
    apply,
    insert(i, ch) { const v = visible(); const op = { type: 'ins', id: [++clock, replica], parent: i ? v[i - 1].key : 'root', ch }; apply(op); return op; },
    delete(i) { const op = { type: 'del', target: visible()[i].key }; apply(op); return op; },
    text: () => visible().map((n) => n.ch).join(''),
  };
}

export function createIndexDoc() {
  let s = '';
  const apply = (op) => { s = op.type === 'ins' ? s.slice(0, op.pos) + op.ch + s.slice(op.pos) : s.slice(0, op.pos) + s.slice(op.pos + 1); };
  return {
    apply,
    insert(pos, ch) { const op = { type: 'ins', pos, ch }; apply(op); return op; },
    delete(pos) { const op = { type: 'del', pos }; apply(op); return op; },
    text: () => s,
  };
}

const anaEdits = (d) => [...' quick'].map((ch, i) => d.insert(3 + i, ch));
const benEdits = (d) => [d.delete(4), d.delete(4), d.delete(4), ...[...'cat'].map((ch, i) => d.insert(4 + i, ch))];

export function session(make, seed = 57) {
  const docs = [0, 1, 2].map((r) => make(r + 1));
  const base = make(0);
  const seedOps = [...START].map((ch, i) => base.insert(i, ch));
  docs.forEach((d) => seedOps.forEach((op) => d.apply(op)));
  const fromAna = anaEdits(docs[0]);
  const fromBen = benEdits(docs[1]);
  fromBen.forEach((op) => docs[0].apply(op));
  fromAna.forEach((op) => docs[1].apply(op));
  const cleo = (r) => {
    const d = make(3);
    seedOps.forEach((op) => d.apply(op));
    const a = [...fromAna];
    const b = [...fromBen];
    while (a.length || b.length) d.apply((b.length && (!a.length || r() < 0.5) ? b : a).shift());
    return d.text();
  };
  const r = rng(seed);
  const outcomes = new Map();
  for (let i = 0; i < ORDERS; i++) { const t = cleo(r); outcomes.set(t, (outcomes.get(t) || 0) + 1); }
  return { ana: docs[0].text(), ben: docs[1].text(), cleo: cleo(rng(seed + 1)), outcomes };
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">Ana, Ben and Cleo each have a copy of <q>${START}</q> open. At the same moment, Ana types <q>quick</q> after <q>The</q> and Ben replaces <q>fox</q> with <q>cat</q>. Each applies their own edits at once and the other's when they arrive. Cleo only reads, and gets both streams mixed in a random order. ${fixed ? 'Edits travel as CRDT operations: each character has an id and names the character it was typed after.' : 'Edits travel as positions: insert this letter at index 4, delete index 4.'}</p>
    <button type="button" data-run style="${BTN}font-weight:600;margin-top:8px;">Sync the three copies</button>
    <div data-out role="status" style="margin-top:8px;font-size:13px;line-height:1.6;"></div>`;
  vp.querySelector('[data-run]').addEventListener('click', () => {
    const s = session(fixed ? createRga : () => createIndexDoc());
    const row = (who, t) => `<li style="display:grid;grid-template-columns:3rem minmax(0,1fr);gap:8px;"><span>${who}</span><span><code style="overflow-wrap:anywhere;">${esc(t)}</code> ${t === WANT ? `<span style="color:${OK};">✓</span>` : `<span style="color:${BAD};">✗</span>`}</span></li>`;
    const agree = s.outcomes.get(WANT) || 0;
    vp.querySelector('[data-out]').innerHTML = `<ul role="list" style="list-style:none;padding:0;margin:0;display:grid;gap:4px;">${row('Ana', s.ana)}${row('Ben', s.ben)}${row('Cleo', s.cleo)}</ul>
      <p style="margin:8px 0 0;">${fixed
        ? `<strong style="color:${OK};">All three copies read <q>${WANT}</q></strong> Over ${ORDERS.toLocaleString('en')} random delivery orders, Cleo's copy came out ${s.outcomes.size === 1 ? 'one way' : `${s.outcomes.size} ways`}, every time with both edits.`
        : `<strong style="color:${BAD};">The copies disagree.</strong> Over ${ORDERS.toLocaleString('en')} random delivery orders, Cleo's copy came out ${s.outcomes.size} different ways, and only ${agree} of the ${ORDERS.toLocaleString('en')} orders gave what Ana and Ben both meant. Index 4 meant a different letter once the other person's edit had landed.`}</p>`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
