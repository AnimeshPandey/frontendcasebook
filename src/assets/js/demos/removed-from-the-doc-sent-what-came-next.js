import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

// Port of the book's chapter 96 revocation model; same seeds, so it prints the book's numbers.
export const RTT = 80;
export const PUSH_MS = 300;
export const REPLICA_MS = 5;
export const LEADER_MS = 45;
export const AUTOSAVE_MS = 5000;
export const HORIZON_MS = 600000;
export const COUNT = 400;
export const DAY_READS = 10000;
export const STORY = 6;
export const SCALE_S = 300;

export const POLICIES = {
  cache5: { name: 'Cache answers for 5 minutes, check on a replica', ttl: 300000, push: false, read: 'replica' },
  cache30: { name: 'Cache answers for 30 seconds, check on a replica', ttl: 30000, push: false, read: 'replica' },
  pushReplica: { name: 'Push removals, check on a replica', ttl: 300000, push: true, read: 'replica' },
  pushToken: { name: "Push removals, check at the content's token", ttl: 300000, push: true, read: 'token' },
  pushLeader: { name: 'Push removals, always read the leader', ttl: 300000, push: true, read: 'leader' },
};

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
    int(min, max) {
      return min + Math.floor(this.next() * (max - min + 1));
    },
  };
}

export const lag = (rng) => (rng.next() < 0.9 ? rng.int(0, 1000) : rng.int(1000, 15000));

export function revocations(rng, n) {
  return Array.from({ length: n }, () => ({
    cacheAge: rng.next(),
    editing: rng.next() < 0.5,
    saveAt: rng.int(1, AUTOSAVE_MS),
    lags: Array.from({ length: 12 }, () => lag(rng)),
    write: rng.int(500, 10000),
  }));
}

export function readMix(rng, n) {
  return Array.from({ length: n }, () => ({ age: rng.next() < 0.02 ? rng.int(0, 5000) : rng.int(60000, 86400000), lag: lag(rng) }));
}

export function checkLatency(p, ageMs, lagMs) {
  if (p.read === 'leader') return LEADER_MS;
  if (p.read === 'token' && lagMs > ageMs) return LEADER_MS;
  return REPLICA_MS;
}

export function revoke(r, p) {
  let k = 0;
  const nextLag = () => r.lags[k++ % (r.lags.length - 1)];
  let readOnlyAt = Infinity;
  let how = 'push';
  if (p.push) readOnlyAt = PUSH_MS;
  else {
    how = 'cache';
    for (let t = p.ttl * (1 - r.cacheAge); t < HORIZON_MS && readOnlyAt === Infinity; t += p.ttl) if (nextLag() <= t) readOnlyAt = t;
  }
  if (r.editing && r.saveAt + RTT < readOnlyAt) {
    readOnlyAt = r.saveAt + RTT;
    how = 'autosave';
  }
  if (readOnlyAt === Infinity) how = 'never';
  const staleMs = Math.min(readOnlyAt, HORIZON_MS);
  const fetchAt = r.write + 100;
  const replicaLag = r.lags[r.lags.length - 1];
  const leaked = p.read === 'replica' && replicaLag > fetchAt;
  return { staleMs, how, lostMs: r.editing ? staleMs : 0, leaked, fetchAt, replicaLag, checkMs: checkLatency(p, fetchAt - r.write, replicaLag) };
}

const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const p95 = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length * 0.95)];

const cache = new Map();
export function run(id) {
  if (cache.has(id)) return cache.get(id);
  const p = POLICIES[id];
  const rs = revocations(mulberry32(960), COUNT);
  const mix = readMix(mulberry32(961), DAY_READS);
  const out = rs.map((r) => revoke(r, p));
  const secs = out.map((o) => o.staleMs / 1000);
  const editing = out.filter((o, i) => rs[i].editing);
  const reading = out.filter((o, i) => !rs[i].editing);
  const s = {
    id,
    rs,
    out,
    avg: mean(secs),
    p95: p95(secs),
    editors: editing.length,
    lost: mean(editing.map((o) => o.lostMs / 1000)),
    readers: reading.length,
    readersAvg: mean(reading.map((o) => o.staleMs / 1000)),
    leaked: out.filter((o) => o.leaked).length,
    dayMs: mean(mix.map((m) => checkLatency(p, m.age, m.lag))),
    freshReads: out.filter((o) => o.checkMs === LEADER_MS).length,
  };
  cache.set(id, s);
  return s;
}

export const leaks = () => run('pushReplica').out.map((o, i) => (o.leaked ? i : -1)).filter((i) => i >= 0);

export const sec = (ms) => `${(ms / 1000).toFixed(1)} s`;
const s1 = (x) => `${x.toFixed(1)} s`;
const ms1 = (x) => `${x.toFixed(1)} ms`;

export function headline(s) {
  if (s.id === 'cache5')
    return { text: `After a removal, the controls stayed up ${s1(s.avg)} on average (${s1(s.p95)} at the 95th percentile), and new content reached the removed person in ${s.leaked} of ${COUNT} revocations.`, tone: 'bad' };
  return { text: `After a removal, the controls came down in ${s1(s.avg)}, and new content reached the removed person in ${s.leaked} of ${COUNT} revocations, at ${ms1(s.dayMs)} a check over a typical day.`, tone: 'ok' };
}

const CONTROLS = {
  push: 'The pushed removal reaches their tab. It drops its answers for this document and switches to read-only.',
  autosave: 'Their next autosave is refused, and only then does the tab switch to read-only.',
  cache: "The tab's cached answer has run out and the replica it asks has caught up, so the controls come down.",
  never: 'The controls are still up at the end of the ten minutes the model follows.',
};

export function timeline(i, id) {
  const s = run(id);
  const r = s.rs[i];
  const o = s.out[i];
  const p = POLICIES[id];
  const behind = `The replica is ${sec(o.replicaLag)} behind`;
  let fetch;
  if (p.read === 'leader') fetch = { text: `Their tab asks for the new version. The check reads the leader (${LEADER_MS} ms), which has the removal, and says no.`, tone: 'ok' };
  else if (p.read === 'token' && o.checkMs === LEADER_MS) fetch = { text: `Their tab asks for the new version, and the check carries the token saved with it. ${behind}, older than the token, so the service reads fresher data (${LEADER_MS} ms) and says no.`, tone: 'ok' };
  else if (p.read === 'token') fetch = { text: `Their tab asks for the new version, and the check carries the token saved with it. ${behind}, newer than the token, so it says no in ${REPLICA_MS} ms.`, tone: 'ok' };
  else if (o.leaked) fetch = { text: `Their tab asks for the new version. ${behind} and has not seen the removal, so the check says yes and the new content is sent.`, tone: 'bad' };
  else fetch = { text: `Their tab asks for the new version. ${behind} and has seen the removal, so the check says no.`, tone: 'ok' };
  const events = [
    { t: 0, text: 'The owner removes them from the document.' },
    { t: r.write, text: 'The owner adds new content.' },
    { t: o.fetchAt, ...fetch },
    { t: o.staleMs, text: CONTROLS[o.how] },
  ].sort((a, b) => a.t - b.t);
  return { n: i + 1, editing: r.editing, leaked: o.leaked, events };
}

function follow(i, id) {
  const t = timeline(i, id);
  const who = t.editing ? 'was typing in the document' : 'was reading, not typing';
  const story = i === STORY ? " This is Kalle's removal in the story." : '';
  return `<p class="dk-m-0 dk-fw-600">Revocation ${t.n} of ${COUNT}</p>
    <p class="dk-m-t4 dk-fs-12 dk-muted">The removed person ${who}.${story}</p>
    <ol class="dk-list-none dk-m-t6 dk-p-0">${t.events.map((e) => `<li class="dk-p-4-0 dk-border-t dk-break"><strong class="dk-tabular">${sec(e.t)}</strong> ${e.tone ? status(e.text, e.tone) : e.text}</li>`).join('')}</ol>`;
}

function bars(s, fixed) {
  const rows = [['Average', s.avg], ['95th percentile', s.p95]];
  return `<p class="dk-m-t12 dk-fw-600">How long the controls stayed up after a removal</p>
    <ul class="dk-list-none dk-m-t4 dk-p-0">${rows.map(([k, v]) => `<li class="dk-p-4-0"><span class="dk-flex dk-wrap dk-between dk-gap-4-12"><span class="dk-min-w-0">${k}</span><strong class="dk-tabular">${s1(v)}</strong></span>
      <span class="dk-block dk-h-8 dk-mt-2 dk-r-4 dk-bg-surface-2 dk-overflow-hidden"><span class="dk-block dk-h-8 ${fixed ? 'dk-bg-ok' : 'dk-bg-critical'}" data-w="${Math.min(100, (v / SCALE_S) * 100).toFixed(2)}"></span></span></li>`).join('')}</ul>
    <p class="dk-m-t4 dk-fs-12 dk-muted">The bars run from 0 to ${SCALE_S} s, the length of the 5-minute cache.</p>`;
}

function squares(s) {
  const label = s.leaked
    ? `${s.leaked} of ${COUNT} squares are red: in those revocations the removed person was sent content added after the removal.`
    : `0 of ${COUNT} squares are red: no removed person was sent content added after the removal.`;
  return `<p class="dk-m-t12 dk-fw-600">The ${COUNT} revocations, one square each</p>
    <div class="dk-flex dk-wrap dk-mt-4" role="img" aria-label="${label}">${s.out.map((o) => `<span class="dk-inline-block dk-w-10 dk-h-10 dk-m-1 dk-r-2 ${o.leaked ? 'dk-bg-critical' : 'dk-bg-ok'}"></span>`).join('')}</div>
    <p class="dk-m-t4 dk-fs-12 dk-muted">${label}</p>`;
}

function figures(s) {
  const rows = [
    [`Typing lost, average of the ${s.editors} who were editing`, s1(s.lost)],
    [`Controls up, average of the ${s.readers} who were only reading`, s1(s.readersAvg)],
    ['New content sent after the removal', `${s.leaked} of ${COUNT}`],
    [`Check time, average of a typical day's ${DAY_READS.toLocaleString('en-US')} checks`, ms1(s.dayMs)],
  ];
  return `<ul class="dk-list-none dk-m-t10 dk-p-0">${rows.map(([k, v]) => `<li class="dk-flex dk-wrap dk-between dk-gap-4-12 dk-p-4-0 dk-border-t"><span class="dk-min-w-0">${k}</span><strong class="dk-tabular">${v}</strong></li>`).join('')}</ul>`;
}

function others(fixed) {
  const ids = fixed ? ['pushLeader'] : ['cache30', 'pushReplica'];
  const items = ids.map((id) => {
    const s = run(id);
    return `<li class="dk-p-2-0">${POLICIES[id].name}: controls up ${s1(s.avg)} on average, new content sent in ${s.leaked} of ${COUNT}, ${ms1(s.dayMs)} a check.</li>`;
  });
  if (fixed) items.push(`<li class="dk-p-2-0">Checks at the token right after a write: ${run('pushToken').freshReads} of ${COUNT} refetches, 0.1 s after the new content, needed the fresher ${LEADER_MS} ms read.</li>`);
  return `<p class="dk-m-t12 dk-fw-600">${fixed ? 'Compared with' : 'Other settings, same revocations'}</p><ul class="dk-m-t4 dk-pl-20">${items.join('')}</ul>`;
}

export function render(id) {
  const fixed = id !== 'cache5';
  const s = run(id);
  return `${figures(s)}${bars(s, fixed)}${squares(s)}${others(fixed)}`;
}

function setup(vp, fixed) {
  const id = fixed ? 'pushToken' : 'cache5';
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">The book's model: ${COUNT} times, someone loses access to a document they have open, and then the owner adds new content to it. ${fixed
      ? 'The server pushes each removal to the open tab, which drops its answers for that document. Every save stores a consistency token with the content, and a check for that content must use data at least as new as the token.'
      : 'The tab keeps each permission answer for 5 minutes. The server checks access on a database replica, usually less than a second behind and now and then up to 15 s.'}</p>
    <div class="dk-mt-8">${btn(`Replay ${COUNT} revocations`, 'data-run', true)}</div>
    <p class="dk-m-t10 dk-fs-13 dk-lh-15" data-status role="status"></p>
    <div class="dk-fs-13 dk-lh-15" data-out></div>`;
  const out = vp.querySelector('[data-out]');
  const say = vp.querySelector('[data-status]');
  vp.querySelector('[data-run]').addEventListener('click', () => {
    const list = leaks();
    let at = list.indexOf(STORY);
    const h = headline(run(id));
    say.innerHTML = status(h.text, h.tone);
    out.innerHTML = `${render(id)}
      <p class="dk-m-t12 dk-fw-600">Follow one revocation that a replica check leaked</p>
      <div class="dk-mt-4 dk-p-8 dk-border dk-r-6" data-follow>${follow(list[at], id)}</div>
      <div class="dk-mt-8">${btn(`Follow the next of the ${list.length} leaks`, 'data-next')}</div>`;
    out.querySelectorAll('[data-w]').forEach((e) => { e.style.width = `${e.dataset.w}%`; });
    const box = out.querySelector('[data-follow]');
    out.querySelector('[data-next]').addEventListener('click', () => {
      at = (at + 1) % list.length;
      const t = timeline(list[at], id);
      box.innerHTML = follow(list[at], id);
      say.innerHTML = status(`Revocation ${t.n} of ${COUNT}: ${t.leaked ? 'the new content was sent' : 'the new content was refused'}.`, t.leaked ? 'bad' : 'ok');
    });
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, false),
    renderFixed: (vp) => setup(vp, true),
  });
}
