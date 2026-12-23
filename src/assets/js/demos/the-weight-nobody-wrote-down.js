import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const MATRIX = {
  options: ['client-side SPA', 'SSR with hydration', 'static pages + islands', 'server components'],
  criteria: ['performance', 'team familiarity', 'SEO', 'interactivity', 'operating cost'],
  scores: [
    [2, 5, 2, 5, 5],
    [3, 4, 5, 4, 3],
    [5, 2, 5, 3, 4],
    [4, 2, 5, 4, 3],
  ],
};
export const JANUARY = [0.3, 0.25, 0.15, 0.15, 0.15];
// The book's undo time for a rendering strategy, charged in full for every switch.
export const UNDO_WEEKS = 26;
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const CONTEXT = 'the launch is 9 months away; all six engineers have shipped the SPA and none has shipped islands; most recipe readers will come from search, on phones';

// fact: true when the proposal changes something the January context records.
export const PROPOSALS = [
  { month: 3, who: 'Rasmus, new to the team', j: 1, to: 0.3, says: 'Everyone here knows the SPA, so familiarity should count for more', fact: false },
  { month: 5, who: 'the performance lead', j: 0, to: 0.35, says: 'Recipes are read on phones, so performance should count for more', fact: false },
  { month: 8, who: 'Ifeoma, the product manager', j: 1, to: 0.35, says: 'The launch has moved up from 9 months away to 3', fact: true },
  { month: 10, who: 'the marketing lead', j: 2, to: 0.25, says: 'Readers find recipes through search, so SEO should count for more', fact: false },
];

export const totals = (m, w) => m.scores.map((row) => row.reduce((a, s, j) => a + s * w[j], 0));

export function winner(m, w) {
  const t = totals(m, w);
  let best = 0;
  for (let i = 1; i < t.length; i++) if (t[i] > t[best] + 1e-12) best = i;
  return m.options[best];
}

export function reweight(w, j, delta) {
  const rest = 1 - w[j];
  return w.map((x, k) => (k === j ? x + delta : rest === 0 ? 0 : (x * (rest - delta)) / rest));
}

export const setWeight = (w, j, value) => reweight(w, j, value - w[j]);

export function flipPoint(m, w, j) {
  const a = m.options.indexOf(winner(m, w));
  const rest = 1 - w[j];
  const line = (i) => {
    const others = m.scores[i].reduce((s, x, k) => (k === j ? s : s + x * w[k]), 0);
    return { at0: totals(m, w)[i], slope: m.scores[i][j] - others / rest };
  };
  const top = line(a);
  let best = null;
  let bestSlope = 0;
  m.options.forEach((name, b) => {
    if (b === a) return;
    const l = line(b);
    if (l.slope === top.slope) return;
    const d = (top.at0 - l.at0) / (l.slope - top.slope);
    if (w[j] + d < 0 || w[j] + d > 1) return;
    const tie = best !== null && Math.abs(d - best.delta) < 1e-12;
    // Past a tied crossing, the steepest line in that direction wins.
    if (!best || (tie ? Math.sign(d) * l.slope > Math.sign(d) * bestSlope : Math.abs(d) < Math.abs(best.delta))) {
      best = { delta: d, to: name };
      bestSlope = l.slope;
    }
  });
  return best;
}

export function restsOn(m, w) {
  return m.criteria
    .map((criterion, j) => ({ criterion, j, weight: w[j], flip: flipPoint(m, w, j) }))
    .filter((x) => x.flip)
    .sort((a, b) => Math.abs(a.flip.delta) - Math.abs(b.flip.delta))[0];
}

export function factsAt(month) {
  return PROPOSALS.filter((p) => p.fact && p.month <= month).reduce((w, p) => setWeight(w, p.j, p.to), [...JANUARY]);
}

// policy: 'keep' and 'rerun' have only the slide; 'adr' has the decision record.
export function replay(policy) {
  let w = [...JANUARY];
  let choice = winner(MATRIX, w);
  let adr = 7;
  const records = [{ id: adr, choice, weights: w, supersededBy: null }];
  let dissents = 0;
  let edits = 0;
  const steps = PROPOSALS.map((p) => {
    const before = choice;
    const record = adr;
    const rerun = policy === 'rerun' || (policy === 'adr' && p.fact);
    if (rerun) {
      w = setWeight(w, p.j, p.to);
      choice = winner(MATRIX, w);
      if (policy === 'rerun') edits++;
    } else if (policy === 'adr') dissents++;
    if (policy === 'adr' && choice !== before) {
      adr = 12;
      records[records.length - 1].supersededBy = adr;
      records.push({ id: adr, choice, weights: w, supersededBy: null });
    }
    return { p, before, after: choice, rerun, record, weights: w, totals: totals(MATRIX, w), switched: choice !== before };
  });
  const byMonth = MONTHS.map((_, i) => steps.filter((s) => s.p.month <= i + 1).reduce((c, s) => s.after, records[0].choice));
  const truth = MONTHS.map((_, i) => winner(MATRIX, factsAt(i + 1)));
  const switches = steps.filter((s) => s.switched).length;
  return {
    steps, byMonth, truth, records, dissents, edits, switches,
    weeks: switches * UNDO_WEEKS,
    wrongMonths: byMonth.filter((c, i) => c !== truth[i]).length,
  };
}

const fmt = (x) => x.toFixed(2);
const adrName = (id) => `ADR-${String(id).padStart(4, '0')}`;
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const cap = (x) => x[0].toUpperCase() + x.slice(1);
const ranked = (t) => MATRIX.options.map((o, i) => ({ o, t: t[i] })).sort((a, b) => b.t - a.t);

function recordBox(fixed) {
  const t = ranked(totals(MATRIX, JANUARY));
  if (!fixed) {
    return `<p class="dk-m-0 dk-fw-700">The January slide</p>
      <p class="dk-m-t4">${t.map((x) => `${x.o} ${fmt(x.t)}`).join(', ')}. Winner: ${t[0].o}.</p>`;
  }
  const r = restsOn(MATRIX, JANUARY);
  return `<p class="dk-m-0 dk-fw-700">${adrName(7)}, accepted in January</p>
    <p class="dk-m-t4"><strong>Context:</strong> ${CONTEXT}.</p>
    <p class="dk-m-t4"><strong>Options:</strong> all four, including the client-side SPA the app already uses.</p>
    <p class="dk-m-t4"><strong>Decision:</strong> ${t[0].o}, ${fmt(t[0].t)}, against ${t[1].o} ${fmt(t[1].t)} and ${t[2].o} ${fmt(t[2].t)}.</p>
    <p class="dk-m-t4"><strong>Rests on:</strong> ${r.criterion}, weighted ${fmt(r.weight)} because the launch is 9 months away. At ${(r.weight + r.flip.delta).toFixed(3)}, ${r.flip.to} wins.</p>
    <p class="dk-m-t4"><strong>Revisit when:</strong> a fact in the context changes, such as the launch date. Disagreement with no new fact is recorded as dissent.</p>`;
}

function stepNote(s, policy, run) {
  const name = MATRIX.criteria[s.p.j];
  const top = ranked(s.totals);
  const result = `${top[0].o} ${fmt(top[0].t)} against ${top[1].o} ${fmt(top[1].t)}`;
  if (policy === 'keep') return `Nothing on the slide says what the choice depends on, so the team keeps ${s.after}.`;
  if (policy === 'rerun') return `Re-ran the slide with ${name} at ${fmt(s.p.to)}: ${result}. ${s.switched ? `Switched from ${s.before} to ${s.after}.` : `Stayed with ${s.after}.`}`;
  if (s.rerun) return `The launch date is in ${adrName(s.record)}'s context, and it changed. Re-ran with ${name} at ${fmt(s.p.to)}: ${result}. ${s.switched ? `${adrName(run.records[run.records.length - 1].id)} supersedes ${adrName(s.record)}.` : `${adrName(s.record)} stands.`}`;
  const r = restsOn(MATRIX, run.records.find((x) => x.id === s.record).weights);
  const focus = r.j === s.p.j ? ` ${cap(name)} is the weight this record rests on, so this is the argument worth having.` : '';
  return `${adrName(s.record)}'s context already covers this, and no fact in it changed.${focus} ${cap(s.after)} stays, and the dissent goes in the record.`;
}

function timeline(run) {
  const spans = [];
  run.byMonth.forEach((c, i) => {
    const ok = c === run.truth[i];
    const last = spans[spans.length - 1];
    if (last && last.c === c && last.ok === ok) last.to = i;
    else spans.push({ c, ok, from: i, to: i });
  });
  return spans.map((s) => {
    const when = s.from === s.to ? MONTHS[s.from] : `${MONTHS[s.from]} to ${MONTHS[s.to]}`;
    const why = s.ok ? 'matches that month\'s facts' : `that month's facts pick ${run.truth[s.to]}`;
    return `<li class="dk-p-4-0 dk-border-t"><strong>${when}:</strong> ${s.c}, <span class="${s.ok ? 'dk-ok' : 'dk-bad'}">${why}</span></li>`;
  }).join('');
}

function yearEnd(run, policy) {
  if (policy === 'keep') return `The slide still says ${run.records[0].choice}, ${fmt(ranked(totals(MATRIX, JANUARY))[0].t)}. Nothing on it shows that the launch date mattered.`;
  if (policy === 'rerun') {
    const top = ranked(run.steps[run.steps.length - 1].totals)[0];
    return `The slide has been edited ${plural(run.edits, 'time', 'times')} and now says ${top.o}, ${fmt(top.t)}. January's weights, and the reasons for them, are gone.`;
  }
  return `${run.records.map((r) => `${adrName(r.id)} (${r.supersededBy ? `superseded by ${adrName(r.supersededBy)}` : 'accepted'})`).join(' and ')}, with ${plural(run.dissents, 'dissent', 'dissents')} recorded. Why the team chose ${run.records[0].choice} in January can still be read.`;
}

function report(run, policy) {
  const head = status(`${cap(plural(run.switches, 'switch', 'switches'))} of approach: ${run.weeks} engineer-weeks to undo. ${run.wrongMonths} of 12 months built on an option that month's facts didn't pick.`, run.wrongMonths ? 'bad' : 'ok');
  const steps = run.steps.map((s) => `<li class="dk-p-6-0 dk-border-t"><strong>${MONTHS[s.p.month - 1]}, ${s.p.who}:</strong> "${s.p.says}." <span class="dk-block dk-mt-4 dk-fs-12 dk-muted">${stepNote(s, policy, run)}</span></li>`).join('');
  const more = `
    <p class="dk-m-t10 dk-fw-700">The four proposals</p>
    <ol class="dk-list-none dk-m-t4 dk-p-0">${steps}</ol>
    <p class="dk-m-t10 dk-fw-700">What the team built on, month by month</p>
    <ul class="dk-list-none dk-m-t4 dk-p-0">${timeline(run)}</ul>
    <p class="dk-m-t10"><strong>The record in December:</strong> ${yearEnd(run, policy)}</p>`;
  return { live: `<p class="dk-m-0">${head}</p>`, more };
}

function setup(vp, mode, ui) {
  const fixed = mode === 'fixed';
  const policy = () => (fixed ? 'adr' : ui.policy);
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">In January a team picks how to render new recipe pages. Four people propose changes over the year, and one of them, in August, changes a fact. Each switch of approach costs ${UNDO_WEEKS} engineer-weeks to undo, the book's figure for a rendering strategy. ${fixed
      ? 'The decision is kept as an ADR in the repository. A proposal that changes a fact in its context is re-run, and a new winner gets a new ADR that supersedes the old one.'
      : 'The decision is kept as the slide from the January meeting, with the totals and the winner.'}</p>
    <div class="dk-mt-8 dk-p-10-12 dk-border dk-r-8 dk-bg-surface-2 dk-fs-13 dk-lh-15 dk-break">${recordBox(fixed)}</div>
    ${fixed ? '' : `<label class="dk-block dk-m-t8 dk-fs-13 dk-fw-700" for="wnwd-policy">With no reasons on record, the team</label>
    <select id="wnwd-policy" data-policy class="dk-block dk-w-full dk-border-box dk-mt-4 dk-p-6-8 dk-r-6 dk-border dk-bg dk-ink dk-font-inherit">
      <option value="rerun"${ui.policy === 'rerun' ? ' selected' : ''}>re-runs the matrix each time</option>
      <option value="keep"${ui.policy === 'keep' ? ' selected' : ''}>keeps January's answer</option>
    </select>`}
    <div class="dk-mt-8">${btn('Replay the year', 'data-run', true)}</div>
    <div data-out role="status" class="dk-mt-10 dk-fs-13 dk-lh-15"></div>
    <div data-more class="dk-fs-13 dk-lh-15 dk-break"></div>`;
  const out = vp.querySelector('[data-out]');
  const more = vp.querySelector('[data-more]');
  const show = () => {
    ui.ran = true;
    const html = report(replay(policy()), policy());
    out.innerHTML = html.live;
    more.innerHTML = html.more;
  };
  const select = vp.querySelector('[data-policy]');
  if (select) select.addEventListener('change', (e) => { ui.policy = e.target.value; if (ui.ran) show(); });
  vp.querySelector('[data-run]').addEventListener('click', show);
  if (ui.ran) show();
}

export function initDemo(root) {
  const ui = { policy: 'rerun', ran: false };
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken', ui),
    renderFixed: (vp) => setup(vp, 'fixed', ui),
  });
}
