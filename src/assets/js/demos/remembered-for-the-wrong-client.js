import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const PEOPLE = 2000;
export const CONFUSE = 0.01;
export const MISFILE = 0.05;
export const OTTILIE = 469;
export const CLIENTS = ['client A', 'client B', 'client C', 'client D', 'client E', 'client F'];
export const SCOPES = {
  user: 'one memory per person, recalled in every project',
  project: 'a separate memory per project',
  split: 'per project, plus a profile for preferences only',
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

// Same draws as the book's users() and scope(), so the counts match chapter 116.
export function users(rng, n) {
  return Array.from({ length: n }, () => {
    const projects = rng.int(3, 6);
    const memories = Array.from({ length: 40 }, () => {
      const kind = rng.next() < 0.3 ? 'preference' : 'fact';
      return { kind, project: rng.int(0, projects - 1), classedAsPreference: kind === 'preference' ? rng.next() < 1 - MISFILE : rng.next() < MISFILE };
    });
    return { projects, rivals: rng.next() < 0.25 ? [0, 1] : null, memories, sessions: Array.from({ length: 40 }, () => rng.int(0, projects - 1)) };
  });
}

export function scope(rng, us, s, watch = -1) {
  let sessions = 0;
  let leaked = 0;
  let rival = 0;
  let missingPreference = 0;
  const seen = { leaked: [], missing: [] };
  us.forEach((u, ui) => {
    u.sessions.forEach((p, si) => {
      sessions++;
      const visible = (m) => s === 'user' || m.project === p || (s === 'split' && m.classedAsPreference);
      for (const [mi, m] of u.memories.entries()) {
        if (m.kind !== 'fact' || m.project === p) continue;
        if (rng.next() < CONFUSE && visible(m)) {
          leaked++;
          const r = Boolean(u.rivals && u.rivals.includes(m.project) && u.rivals.includes(p));
          if (r) rival++;
          if (ui === watch) seen.leaked.push({ conversation: si + 1, project: p, from: m.project, memory: mi + 1, rival: r, misfiled: m.classedAsPreference });
        }
      }
      const asks = rng.next() < 0.5;
      const prefs = u.memories.filter((m) => m.kind === 'preference');
      const need = prefs[rng.int(0, Math.max(0, prefs.length - 1))];
      if (asks && need && !visible(need)) {
        missingPreference++;
        if (ui === watch) seen.missing.push({ conversation: si + 1, project: p, from: need.project });
      }
    });
  });
  const per1000 = (x) => (x / sessions) * 1000;
  return { leaked: per1000(leaked), rival: per1000(rival), missingPreference: per1000(missingPreference), counts: { sessions, leaked, rival, missingPreference }, seen };
}

// The memory panel's "move" files a misfiled fact back under its project.
export function refile(us, who, memory) {
  return us.map((u, k) => (k === who ? { ...u, memories: u.memories.map((m, j) => (j === memory - 1 ? { ...m, classedAsPreference: false } : m)) } : u));
}

let firm;
const cache = new Map();
export function quarter(s, moved = false) {
  const key = `${s}:${moved}`;
  if (!cache.has(key)) {
    firm ??= users(mulberry32(116), PEOPLE);
    const people = moved ? refile(firm, OTTILIE, misfiled()) : firm;
    cache.set(key, scope(mulberry32(1161), people, s, OTTILIE));
  }
  return cache.get(key);
}
export function misfiled() {
  firm ??= users(mulberry32(116), PEOPLE);
  return firm[OTTILIE].memories.findIndex((m) => m.kind === 'fact' && m.classedAsPreference) + 1;
}

export const n = (x) => x.toLocaleString('en-US');
const one = (x) => x.toFixed(1);
const facts = (k) => (k === 1 ? '1 fact' : `${n(k)} facts`);

function list(seen, fixed) {
  if (!seen.leaked.length) return '<p class="dk-m-t8 dk-muted">No conversation brought up another client\'s fact.</p>';
  return `<ul class="dk-list-none dk-m-t8 dk-p-0">${seen.leaked.map((x) => `
    <li class="dk-p-6-0 dk-border-t">Conversation ${x.conversation}, for ${CLIENTS[x.project]}: ${x.rival ? `<strong class="dk-bad">a fact from its rival, ${CLIENTS[x.from]}</strong>` : `a fact from ${CLIENTS[x.from]}`}
      <span class="dk-block dk-fs-12 dk-muted">Memory ${x.memory} of 40${fixed && x.misfiled ? ', filed as a preference' : ''}</span></li>`).join('')}
  </ul>`;
}

export function report(fixed, moved = false) {
  const r = quarter(fixed ? 'split' : 'user', moved);
  const c = r.counts;
  const mine = r.seen.leaked.length;
  const rivals = r.seen.leaked.filter((x) => x.rival).length;
  const tone = mine === 0 ? 'ok' : fixed ? 'warn' : 'bad';
  const head = mine
    ? `${facts(mine)} from another client's project came up in Ottilie's 40 conversations${rivals ? `, ${rivals} from the rival of the client she was working for` : ''}.`
    : "No fact from another client's project came up in Ottilie's 40 conversations.";
  const out = `${status(head, tone)} Across the firm: ${one(r.leaked)} per 1,000 conversations, ${one(r.rival)} from a rival client.`;
  const prefs = `<p class="dk-m-t10">Conversations that lacked a preference she set elsewhere: ${r.seen.missing.length} of her 40. Across the firm: ${one(r.missingPreference)} per 1,000.</p>`;
  const totals = `<p class="dk-m-t8 dk-muted">${n(PEOPLE)} people, ${n(c.sessions)} conversations: ${n(c.leaked)} facts from another project, ${n(c.rival)} from a rival client, ${n(c.missingPreference)} conversations missing a preference.</p>`;
  if (!fixed) return { out, detail: `${list(r.seen, false)}${prefs}${totals}` };
  const p = quarter('project');
  const m = misfiled();
  const panel = `
    <div class="dk-m-t12 dk-p-10-12 dk-border dk-r-8 dk-bg-surface-2">
      <p class="dk-m-0 dk-fw-600">Her memory panel</p>
      <p class="dk-m-t4">Memory ${m}, saved while she worked for ${CLIENTS[firm[OTTILIE].memories[m - 1].project]}, is a fact. Filed under: <strong>${moved ? `${CLIENTS[firm[OTTILIE].memories[m - 1].project]} only` : 'About you, used in every project'}</strong>.</p>
      <div class="dk-mt-8">${btn(moved ? 'Put it back in her profile' : `File it under ${CLIENTS[firm[OTTILIE].memories[m - 1].project]}`, 'data-move')}</div>
    </div>`;
  const compare = `<p class="dk-m-t8 dk-muted">With ${SCOPES.project} and no profile: ${one(p.leaked)} facts from another project per 1,000 conversations, and ${one(p.missingPreference)} per 1,000 missing a preference. Ottilie would have lacked one in ${p.seen.missing.length} of her 40.</p>`;
  return { out, detail: `${list(r.seen, true)}${panel}${prefs}${compare}${totals}` };
}

function setup(vp, fixed) {
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">A quarter at a consulting firm: ${n(PEOPLE)} people, each with 3 to 6 projects, 40 memories and 40 conversations. A fact saved in another project comes up ${CONFUSE * 100}% of the time per memory, when its wording matches the question. Ottilie works for client A, its rival client B, and client C.</p>
    <p class="dk-m-t8 dk-fs-13 dk-lh-15">${fixed
      ? `Facts stay in the memory of the project they came from, and preferences go in a profile every project sees. Each memory is filed as one or the other when it is saved, and ${MISFILE * 100}% are filed wrong.`
      : 'Each person has one memory, and every memory is recalled in every project.'}</p>
    <div class="dk-mt-8">${btn('Run the quarter', 'data-run', true)}</div>
    <p class="dk-m-t10 dk-fs-13 dk-lh-15" data-out role="status"></p>
    <div class="dk-fs-13 dk-lh-15" data-detail></div>`;
  const out = vp.querySelector('[data-out]');
  const detail = vp.querySelector('[data-detail]');
  let moved = false;
  const play = (refocus) => {
    const r = report(fixed, moved);
    out.innerHTML = r.out;
    detail.innerHTML = r.detail;
    const move = detail.querySelector('[data-move]');
    if (!move) return;
    move.addEventListener('click', () => {
      moved = !moved;
      play(true);
    });
    if (refocus) move.focus();
  };
  vp.querySelector('[data-run]').addEventListener('click', () => play(false));
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, false),
    renderFixed: (vp) => setup(vp, true),
  });
}
