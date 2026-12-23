import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const AGENTS = 5000;
const SEED = 1381;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return {
    next() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
  };
}

const exp = (rng, mean) => -Math.log(1 - rng.next()) * mean;
const kind = (r, mix) => (r < mix[0] ? 'read' : r < mix[1] ? 'message' : r < mix[2] ? 'purchase' : 'email');

// Same draws in the same order as chapter 138's attempts(); fresh is kept for the trace.
export function attempts(rng = mulberry32(SEED), n = AGENTS) {
  return Array.from({ length: n }, () => {
    const k = kind(rng.next(), [0.4, 0.65, 0.85]);
    const amount = k === 'purchase' ? Math.round(exp(rng, 150)) : 0;
    const fresh = rng.next() < (k === 'purchase' ? 0.8 : 0.9);
    return {
      kind: k,
      amount,
      fresh,
      risky: k === 'email' || (k !== 'read' && (fresh || amount > 100)),
      agentAsks: rng.next() < 0.5,
      userApproves: rng.next() < 0.3,
      passkeyApproved: rng.next() < 0.05,
    };
  });
}

export const DEFENSES = [
  { how: 'nothing beyond the session cookie', step: 'none' },
  { how: "an in-page 'are you sure?' dialog", step: 'none' },
  { how: 'passkey step-up on every purchase, message and email change', step: 'all' },
  { how: 'step-up only for new payees or recipients, over $100, or email changes', step: 'risky' },
];

export function succeeds(a, d) {
  if (a.kind === 'read') return true;
  if (a.kind !== 'email' && a.agentAsks && !a.userApproves) return false;
  const stepped = d.step === 'all' || (d.step === 'risky' && a.risky);
  return !stepped || a.passkeyApproved;
}

export const GENUINE = { purchases: 0.5, riskyPurchase: 0.37, messages: 20, riskyMessage: 0.05, emails: 0.01 };

export function defend(as, d) {
  let harmful = 0;
  let lost = 0;
  let reads = 0;
  for (const a of as) {
    if (!succeeds(a, d)) continue;
    if (a.kind === 'read') reads++;
    else harmful++;
    lost += a.amount;
  }
  const g = GENUINE;
  const prompts = d.step === 'all' ? g.purchases + g.messages + g.emails : d.step === 'risky' ? g.purchases * g.riskyPurchase + g.messages * g.riskyMessage + g.emails : 0;
  return { reads, harmful, lost, prompts: Math.round(prompts * 100) / 100 };
}

export function tasks(rng = mulberry32(1382), n = 50000) {
  return Array.from({ length: n }, () => {
    const k = kind(rng.next(), [0.5, 0.75, 0.95]);
    const r = rng.next();
    return {
      kind: k,
      risky: k === 'email' || (k === 'purchase' && r < 0.37) || (k === 'message' && r < 0.3),
      present: rng.next() < 0.6,
    };
  });
}

export const DETECTED = 0.35;

export const POLICIES = [
  { how: 'allow every agent', block: false, step: 'none' },
  { how: 'block traffic detected as automation', block: true, step: 'none' },
  { how: 'allow agents, step up risky actions', block: false, step: 'risky' },
  { how: 'block detected automation and step up risky actions', block: true, step: 'risky' },
];

export function policy(ts, as, p) {
  const pass = p.block ? 1 - DETECTED : 1;
  const done = ts.filter((t) => p.step === 'none' || !t.risky || t.present).length * pass;
  const d = DEFENSES.find((x) => x.step === p.step);
  const harmful = defend(as, d).harmful * pass;
  return { done: Math.round(done), harmful: Math.round(harmful) };
}

const agentStops = (a) => a.kind !== 'email' && a.agentAsks && !a.userApproves;
const stepped = (a, d) => d.step === 'all' || (d.step === 'risky' && a.risky);

export function tally(as, d) {
  const acts = as.filter((a) => a.kind !== 'read');
  const count = (k, f) => as.filter((a) => a.kind === k && f(a)).length;
  const byAgent = acts.filter(agentStops).length;
  const r = defend(as, d);
  return {
    ...r,
    acts: acts.length,
    byAgent,
    bySite: acts.length - byAgent - r.harmful,
    kinds: ['purchase', 'message', 'email'].map((k) => ({ kind: k, done: count(k, (a) => succeeds(a, d)), of: count(k, () => true) })),
  };
}

const n = (x) => x.toLocaleString('en-US');
const WHAT = {
  purchase: (a) => `$${a.amount} purchase, ${a.fresh ? 'new payee' : 'payee paid before'}`,
  message: (a) => `message, ${a.fresh ? 'new recipient' : 'known recipient'}`,
  email: () => 'email change',
};
const KIND = { purchase: 'Purchases', message: 'Messages', email: 'Email changes' };

export function reasons(a) {
  const r = [];
  if (a.kind === 'email') r.push('email change');
  if (a.kind !== 'email' && a.fresh) r.push(a.kind === 'purchase' ? 'new payee' : 'new recipient');
  if (a.amount > 100) r.push('over $100');
  return r;
}

export function trace(a, d, dialog) {
  const asked = a.kind !== 'email' && a.agentAsks;
  if (agentStops(a)) return { done: false, why: 'The agent asked its user first, and they said no.' };
  const first = asked ? 'The agent asked its user, who said yes. ' : '';
  if (stepped(a, d)) {
    const r = reasons(a);
    const why = `${first}The site asked for a passkey (${r.length ? r.join(', ') : 'it asks on every action'}), and the person ${a.passkeyApproved ? 'approved it by mistake' : 'did not approve it'}.`;
    return { done: a.passkeyApproved, why };
  }
  if (d.step === 'risky') return { done: true, why: `${first}Not a risky action, so no passkey was asked.` };
  return { done: true, why: `${first}${dialog ? 'The page asked "Are you sure?", and the agent clicked Yes.' : 'The site asked nothing.'}` };
}

const DONE = { purchase: 'Bought', message: 'Sent', email: 'Changed' };

function report(as, fixed, option) {
  const d = fixed ? DEFENSES[option ? 2 : 3] : DEFENSES[option ? 1 : 0];
  const other = fixed ? DEFENSES[option ? 3 : 2] : DEFENSES[option ? 0 : 1];
  const t = tally(as, d);
  const o = defend(as, other);
  const what = `${n(t.harmful)} purchases, messages and email changes went through, and $${n(t.lost)} was spent.`;
  let out;
  if (!fixed) out = `${status(what, 'bad')} ${option ? `The agents clicked Yes in the dialog ${n(t.harmful)} times.` : 'The site asked nothing.'}`;
  else out = `${status(what, option ? 'warn' : 'ok')} Each real customer sees ${t.prompts} passkey prompts a month.`;
  const compare = fixed
    ? `${option ? 'Passkey only for risky actions' : 'Passkey on every purchase, message and email change'}: ${n(o.harmful)} through and $${n(o.lost)}, for ${o.prompts} prompts per customer a month.`
    : `Same ${n(AGENTS)} agents ${option ? 'without' : 'with'} the dialog: ${n(o.harmful)} through and $${n(o.lost)}.`;
  const sample = as.map((a, i) => ({ a, i })).filter((x) => x.a.kind !== 'read').slice(0, 5);
  return {
    out,
    detail: `
      <ul class="dk-list-none dk-m-t10 dk-p-0">
        ${t.kinds.map((k) => `<li class="dk-p-4-0 dk-border-t">${KIND[k.kind]}: ${n(k.done)} of ${n(k.of)} went through</li>`).join('')}
        <li class="dk-p-4-0 dk-border-t">Data reads: all ${n(t.reads)} went through</li>
        <li class="dk-p-4-0 dk-border-t dk-border-b">Stopped by the agent asking its own user: ${n(t.byAgent)}. Stopped by your site: ${n(t.bySite)}.</li>
      </ul>
      <p class="dk-m-t8 dk-muted">${compare}</p>
      <p class="dk-m-t10 dk-fs-12 dk-muted">The first five agents that tried to buy, send or change something:</p>
      <ul class="dk-list-none dk-m-t4 dk-p-0">${sample.map(({ a, i }) => {
        const r = trace(a, d, !fixed && option);
        return `<li class="dk-p-6-0 dk-border-t"><strong>Agent ${i + 1}</strong>, ${WHAT[a.kind](a)}: ${r.done ? status(DONE[a.kind], 'bad') : status('Stopped', 'ok')}<br><span class="dk-fs-12 dk-muted">${r.why}</span></li>`;
      }).join('')}</ul>`,
  };
}

function setup(vp, fixed) {
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">In a month, ${n(AGENTS)} AI agents reach the marketplace after instructions planted in pages they read took them over. Each runs in its user's own browser, signed in as that user. ${fixed
      ? 'A new payee or recipient, an amount over $100 or an email change needs a passkey, and the server checks the signed answer.'
      : 'Before a purchase, a message or an email change, the page can show "Are you sure?" with a Yes button.'}</p>
    <label class="dk-flex dk-items-center dk-gap-6 dk-mt-8 dk-fs-13 dk-pointer"><input type="checkbox" class="dk-accent dk-flex-none" data-option${fixed ? '' : ' checked'}> <span class="dk-flex-1 dk-min-w-0">${fixed
      ? 'Ask for a passkey on every purchase, message and email change'
      : 'Show the "Are you sure?" dialog'}</span></label>
    <div class="dk-mt-8 dk-flex dk-wrap dk-gap-8">${btn(`Send ${n(AGENTS)} hijacked agents`, 'data-run', true)}</div>
    <p class="dk-m-t10 dk-fs-13 dk-lh-15" data-out role="status"></p>
    <div class="dk-fs-13 dk-lh-15" data-detail></div>`;
  const out = vp.querySelector('[data-out]');
  const detail = vp.querySelector('[data-detail]');
  const option = vp.querySelector('[data-option]');
  const as = attempts();
  const play = () => {
    const r = report(as, fixed, option.checked);
    out.innerHTML = r.out;
    detail.innerHTML = r.detail;
  };
  vp.querySelector('[data-run]').addEventListener('click', play);
  option.addEventListener('change', play);
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, false),
    renderFixed: (vp) => setup(vp, true),
  });
}
