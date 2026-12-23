import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const ANSWERS = 1000;
const SEED_PEOPLE = 1131;
const SEED_JUDGE = 1132;

export function mulberry32(seed = 42) {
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

// Same draws as the book's outputs() and judge(), so the counts match chapter 113.
export function outputs(rng, n) {
  return Array.from({ length: n }, () => rng.next() >= 0.15);
}

export const JUDGE = [
  { how: 'a generic "is this answer good?" judge', catches: 0.35, passes: 0.95 },
  { how: "the team's written criteria", catches: 0.6, passes: 0.95 },
  { how: 'criteria plus labelled passes and failures', catches: 0.8, passes: 0.96 },
  { how: 'the same, one pass/fail criterion per call', catches: 0.88, passes: 0.97 },
];
export const PASS_ALL = { how: 'passes every answer without reading it', catches: 0, passes: 1 };

export function judge(rng, human, j) {
  let agree = 0;
  let hp = 0;
  let jp = 0;
  let missed = 0;
  for (const h of human) {
    const v = h ? rng.next() < j.passes : rng.next() >= j.catches;
    if (v === h) agree++;
    if (h) hp++;
    if (v) jp++;
    if (!h && v) missed++;
  }
  const n = human.length;
  const po = agree / n;
  const pe = (hp / n) * (jp / n) + (1 - hp / n) * (1 - jp / n);
  return { agreement: po, kappa: (po - pe) / (1 - pe), missedPer100: (missed / (n - hp)) * 100, n, agree, peoplePassed: hp, judgePassed: jp, missed, chance: pe };
}

export function grade(j) {
  return judge(mulberry32(SEED_JUDGE), outputs(mulberry32(SEED_PEOPLE), ANSWERS), j);
}

// Kappa for fixed catch and pass rates when people fail `failShare` of the answers.
export function expectedKappa(failShare, j) {
  const po = (1 - failShare) * j.passes + failShare * j.catches;
  const jp = (1 - failShare) * j.passes + failShare * (1 - j.catches);
  const pe = (1 - failShare) * jp + failShare * (1 - jp);
  return (po - pe) / (1 - pe);
}

export const fmt = (x) => x.toLocaleString('en-US');
const pct = (part, whole) => `${((part / whole) * 100).toFixed(1)}%`;
const dec = (x) => String(Number(x.toFixed(3)));
const cap = (s) => s[0].toUpperCase() + s.slice(1);

function table(r) {
  const failed = r.n - r.peoplePassed;
  const kept = r.judgePassed - r.missed;
  const cell = 'dk-p-4-6 dk-border-b';
  return `
    <div class="dk-overflow-x-auto dk-mt-10">
      <table class="dk-w-full dk-collapse dk-fs-12 dk-tabular">
        <caption class="dk-text-left dk-muted dk-p-4-0">The ${fmt(r.n)} answers, by who said what</caption>
        <thead><tr>
          <td class="${cell}"></td>
          <th scope="col" class="${cell} dk-text-left">Judge: pass</th>
          <th scope="col" class="${cell} dk-text-left">Judge: fail</th>
        </tr></thead>
        <tbody>
          <tr>
            <th scope="row" class="${cell} dk-text-left dk-fw-400">People: pass (${fmt(r.peoplePassed)})</th>
            <td class="${cell}">${fmt(kept)}</td>
            <td class="${cell}">${fmt(r.peoplePassed - kept)}</td>
          </tr>
          <tr>
            <th scope="row" class="${cell} dk-text-left dk-fw-400">People: fail (${fmt(failed)})</th>
            <td class="${cell} dk-fw-700">${fmt(r.missed)}</td>
            <td class="${cell}">${fmt(failed - r.missed)}</td>
          </tr>
        </tbody>
      </table>
    </div>`;
}

function ladder(failed) {
  const cell = 'dk-p-4-6 dk-border-b';
  const rows = [PASS_ALL, ...JUDGE].map((j) => {
    const r = grade(j);
    return `
      <tr>
        <th scope="row" class="${cell} dk-text-left dk-fw-400">${cap(j.how)}</th>
        <td class="${cell}">${pct(r.agree, r.n)}</td>
        <td class="${cell}">${r.kappa.toFixed(2)}</td>
        <td class="${cell}">${fmt(r.missed)}</td>
      </tr>`;
  }).join('');
  return `
    <div class="dk-overflow-x-auto dk-mt-10">
      <table class="dk-w-full dk-collapse dk-fs-12 dk-tabular">
        <caption class="dk-text-left dk-muted dk-p-4-0">Each step, on the same ${fmt(ANSWERS)} answers</caption>
        <thead><tr>
          <th scope="col" class="${cell} dk-text-left">The judge</th>
          <th scope="col" class="${cell} dk-text-left">Agrees</th>
          <th scope="col" class="${cell} dk-text-left">Kappa</th>
          <th scope="col" class="${cell} dk-text-left">Failures passed, of ${fmt(failed)}</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

export function report(fixed) {
  const j = fixed ? JUDGE[3] : JUDGE[0];
  const r = grade(j);
  const all = grade(PASS_ALL);
  const failed = r.n - r.peoplePassed;
  const kept = r.judgePassed - r.missed;
  const pp = r.peoplePassed / r.n;
  const jp = r.judgePassed / r.n;
  const head = `The judge agreed with people on ${fmt(r.agree)} of ${fmt(r.n)} answers (${pct(r.agree, r.n)}), and passed ${fmt(r.missed)} of the ${fmt(failed)} that people failed.`;
  return {
    out: status(head, fixed ? 'ok' : 'bad'),
    detail: `
      ${table(r)}
      <p class="dk-m-t8">A judge that ${PASS_ALL.how} agrees on ${fmt(all.agree)} of ${fmt(all.n)} (${pct(all.agree, all.n)}), with a kappa of ${all.kappa.toFixed(2)}.</p>
      <p class="dk-m-t8">Kappa: ${r.kappa.toFixed(2)}. Chance agreement is ${dec(pp)}&nbsp;×&nbsp;${dec(jp)} + ${dec(1 - pp)}&nbsp;×&nbsp;${dec(1 - jp)} = ${r.chance.toFixed(3)}, and (${dec(r.agreement)}&nbsp;−&nbsp;${r.chance.toFixed(3)}) ÷ (1&nbsp;−&nbsp;${r.chance.toFixed(3)}) = ${r.kappa.toFixed(2)}.</p>
      <p class="dk-m-t8">It caught ${fmt(failed - r.missed)} of the ${fmt(failed)} failures (${pct(failed - r.missed, failed)}) and kept ${fmt(kept)} of the ${fmt(r.peoplePassed)} passes (${pct(kept, r.peoplePassed)}).</p>
      ${fixed
        ? `${ladder(failed)}
      <p class="dk-m-t8 dk-muted">With this judge's rates in the model, kappa would be ${expectedKappa(0.15, j).toFixed(2)} on a set where people fail 15 in 100 answers, and ${expectedKappa(0.05, j).toFixed(2)} on one where they fail 5 in 100.</p>`
        : `<p class="dk-m-t8 dk-muted">The team's dashboard showed the ${pct(r.agree, r.n)} and nothing else.</p>`}`,
  };
}

function setup(vp, fixed) {
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">Ximena from support graded ${fmt(ANSWERS)} of the help chat's answers by hand, and the judge grades the same ${fmt(ANSWERS)}. ${fixed
      ? 'This judge gets her written criteria, a few other answers she marked as examples, and one pass/fail question per call.'
      : 'This judge is asked only "is this answer good?", and the team reads how often it agrees with her.'}</p>
    <div class="dk-mt-8">${btn(`Grade ${fmt(ANSWERS)} answers`, 'data-run', true)}</div>
    <p class="dk-m-t10 dk-fs-13 dk-lh-15" data-out role="status"></p>
    <div class="dk-fs-13 dk-lh-15" data-detail></div>`;
  const out = vp.querySelector('[data-out]');
  const detail = vp.querySelector('[data-detail]');
  vp.querySelector('[data-run]').addEventListener('click', () => {
    const r = report(fixed);
    out.innerHTML = r.out;
    detail.innerHTML = r.detail;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, false),
    renderFixed: (vp) => setup(vp, true),
  });
}
