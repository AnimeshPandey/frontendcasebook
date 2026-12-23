import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

// value: cost of delay removed, in made-up units.
export const ITEMS = [
  { name: 'checkout redesign', kind: 'feature', points: 11, value: 88 },
  { name: 'remote build cache', kind: 'debt', points: 10, value: 75 },
  { name: 'flaky test quarantine and fixes', kind: 'debt', points: 10, value: 74 },
  { name: 'search autocomplete', kind: 'feature', points: 4, value: 20 },
  { name: 'error monitoring for the SPA', kind: 'debt', points: 3, value: 13 },
  { name: 'onboarding tour', kind: 'feature', points: 2, value: 8 },
  { name: 'design-token migration', kind: 'debt', points: 8, value: 30 },
  { name: 'framework major upgrade', kind: 'debt', points: 12, value: 42 },
];
export const CAPACITY = 20;

export const CACHE = { engineers: 60, runsPerDay: 5, minutesBefore: 24, minutesAfter: 9, waitShare: 0.4, hourlyCost: 100, investment: 40000, weeklyRunCost: 1200, rampWeeks: 4 };
export const ASSUMPTIONS = [
  { label: 'As estimated (40% waited)', change: {} },
  { label: 'Only 20% of a run waited', change: { waitShare: 0.2 } },
  { label: '80% of a run waited', change: { waitShare: 0.8 } },
  { label: 'CI only gets to 18 minutes', change: { minutesAfter: 18 } },
  { label: '12 weeks to adopt it', change: { rampWeeks: 12 } },
  { label: 'It saves only one minute', change: { minutesAfter: 23 } },
];

const total = (list, key) => list.reduce((n, i) => n + i[key], 0);
export const perPoint = (i) => i.value / i.points;

export function fillFromTop(items, capacity) {
  let left = capacity;
  const turns = [...items].sort((a, b) => perPoint(b) - perPoint(a)).map((item) => {
    const turn = { item, left, taken: item.points <= left };
    if (turn.taken) left -= item.points;
    return turn;
  });
  const chosen = turns.filter((t) => t.taken).map((t) => t.item);
  return { chosen, turns, points: total(chosen, 'points'), value: total(chosen, 'value') };
}

export function bestFit(items, capacity) {
  const tried = 2 ** items.length;
  let best = { mask: 0, value: 0, points: 0 };
  let fits = 0;
  for (let mask = 0; mask < tried; mask++) {
    const set = items.filter((_, k) => mask & (1 << k));
    const points = total(set, 'points');
    const value = total(set, 'value');
    if (points > capacity) continue;
    fits++;
    if (value > best.value || (value === best.value && points < best.points)) best = { mask, value, points };
  }
  return { chosen: items.filter((_, k) => best.mask & (1 << k)), points: best.points, value: best.value, tried, fits };
}

export const weeklySaving = (b) => b.engineers * b.runsPerDay * 5 * ((b.minutesBefore - b.minutesAfter) / 60) * b.waitShare * b.hourlyCost;

export function payback(b, horizon = 104) {
  let net = -b.investment;
  let week = null;
  const timeline = [];
  for (let w = 1; w <= horizon; w++) {
    net += weeklySaving(b) * Math.min(1, w / b.rampWeeks) - b.weeklyRunCost;
    timeline.push(Math.round(net));
    if (week === null && net >= 0) week = w;
  }
  return { week, timeline };
}

export const gainPercent = (from, to) => Math.round(((to - from) / from) * 100);

const money = (n) => `${n < 0 ? '-' : '+'}$${Math.abs(n).toLocaleString('en-US')}`;
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const and = (parts) => (parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`);

function rows(mode, plan, cap) {
  const ranked = [...ITEMS].sort((a, b) => perPoint(b) - perPoint(a));
  return ranked.map((item) => {
    const turn = plan.turns && plan.turns.find((t) => t.item === item);
    const inPlan = plan.chosen.includes(item);
    const note = inPlan
      ? 'in the plan'
      : mode === 'broken' ? `left out: needs ${item.points} points, ${turn.left} of ${cap} left on its turn` : 'left out';
    return `<li class="dk-p-6-0 dk-border-t">
      <div class="dk-flex dk-between dk-gap-8"><span class="dk-min-w-0 dk-break">${item.name}</span><span class="dk-flex-none dk-tabular">${item.points} pts, value ${item.value}</span></div>
      <span class="dk-block dk-fs-12 dk-muted">${item.kind}, ${perPoint(item).toFixed(2)} a point</span>
      <span class="dk-block dk-fs-12 dk-fw-700 ${inPlan ? 'dk-ok' : 'dk-muted'}">${note}</span></li>`;
  }).join('');
}

function planReport(mode, cap) {
  const top = fillFromTop(ITEMS, cap);
  const best = bestFit(ITEMS, cap);
  if (mode === 'broken') {
    const lastTaken = Math.max(...top.turns.map((t, i) => (t.taken ? i : -1)));
    const skipped = top.turns.filter((t, i) => !t.taken && i < lastTaken);
    const head = status(`From the top of the list: ${plural(top.chosen.length, 'item', 'items')}, ${top.points} of ${cap} points, worth ${top.value}.`, top.value < best.value ? 'bad' : 'ok');
    const why = skipped.length
      ? `Skipped for size: ${and(skipped.map((t) => `the ${t.item.name} (${t.item.points} points, ${t.left} left)`))}. ${skipped.length === 1 ? 'It' : 'Each'} ranked above items that filled the gap.`
      : 'Every item it skipped ranked below the last one it took.';
    return { live: `<p class="dk-m-0">${head}</p><p class="dk-m-t6">${why}</p>`, list: rows(mode, top, cap) };
  }
  const head = status(`Best of ${best.tried} combinations: ${plural(best.chosen.length, 'item', 'items')}, ${best.points} of ${cap} points, worth ${best.value}.`, 'ok');
  const versus = best.value > top.value
    ? `That's ${best.value - top.value} more than the ${top.value} from the top of the list, ${gainPercent(top.value, best.value)}% more.`
    : `At ${cap} points the top of the list finds the same value, ${top.value}.`;
  return { live: `<p class="dk-m-0">${head}</p><p class="dk-m-t6">${versus} ${best.fits} of the ${best.tried} combinations fit.</p>`, list: rows(mode, best, cap) };
}

function paybackReport(index) {
  const b = { ...CACHE, ...ASSUMPTIONS[index].change };
  const { week, timeline } = payback(b);
  const saving = `It saves $${Math.round(weeklySaving(b)).toLocaleString('en-US')} a week once every team uses it, and costs $${CACHE.weeklyRunCost.toLocaleString('en-US')} a week to run.`;
  if (week === null) {
    return `<p class="dk-m-0">${status('It never pays back its $40,000.', 'bad')}</p>
      <p class="dk-m-t6">${saving} Net position in week 13: ${money(timeline[12])}. In week 104: ${money(timeline[103])}.</p>`;
  }
  return `<p class="dk-m-0">${status(`It pays back its $40,000 in week ${week}.`, 'ok')}</p>
    <p class="dk-m-t6">${saving} Net position in week ${week - 1}: ${money(timeline[week - 2])}. Week ${week}: ${money(timeline[week - 1])}. Week 13: ${money(timeline[12])}.</p>`;
}

function setup(vp, mode, ui) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13">Eight candidates for one quarter. ${fixed
      ? 'The planner tries every combination that fits and keeps the one worth most, then prices the build cache under each assumption.'
      : 'The sheet ranks them by value per point and takes each one that still fits, from the top down.'}</p>
    <p class="dk-m-t8 dk-fs-13">Capacity: <strong class="dk-tabular" data-cap>${ui.cap}</strong> points</p>
    <div class="dk-flex dk-wrap dk-gap-8 dk-mt-6">${btn('1 point fewer', 'data-less')}${btn('1 point more', 'data-more')}${btn('Plan the quarter', 'data-run', true)}</div>
    <div data-out role="status" class="dk-mt-10 dk-fs-13 dk-lh-15"></div>
    <ul data-list class="dk-list-none dk-m-t8 dk-p-0 dk-fs-13 dk-lh-15"></ul>
    ${fixed ? `
    <p class="dk-m-t12 dk-fs-13 dk-fw-700">When the build cache pays for itself</p>
    <label class="dk-block dk-m-t6 dk-fs-13" for="tdr-assume">Try a different guess</label>
    <select id="tdr-assume" data-assume class="dk-block dk-w-full dk-border-box dk-mt-4 dk-p-6-8 dk-r-6 dk-border dk-bg dk-ink dk-font-inherit">
      ${ASSUMPTIONS.map((a, i) => `<option value="${i}"${i === ui.assume ? ' selected' : ''}>${a.label}</option>`).join('')}
    </select>
    <div data-pay role="status" class="dk-mt-8 dk-fs-13 dk-lh-15"></div>` : ''}`;
  const out = vp.querySelector('[data-out]');
  const list = vp.querySelector('[data-list]');
  const plan = () => {
    ui.ran = true;
    vp.querySelector('[data-cap]').textContent = ui.cap;
    const r = planReport(mode, ui.cap);
    out.innerHTML = r.live;
    list.innerHTML = r.list;
  };
  const step = (d) => { ui.cap = Math.min(30, Math.max(10, ui.cap + d)); plan(); };
  vp.querySelector('[data-less]').addEventListener('click', () => step(-1));
  vp.querySelector('[data-more]').addEventListener('click', () => step(1));
  vp.querySelector('[data-run]').addEventListener('click', plan);
  if (fixed) {
    const pay = vp.querySelector('[data-pay]');
    const select = vp.querySelector('[data-assume]');
    const price = () => { ui.assume = Number(select.value); pay.innerHTML = paybackReport(ui.assume); };
    select.addEventListener('change', price);
    price();
  }
  if (ui.ran) plan();
}

export function initDemo(root) {
  const ui = { cap: CAPACITY, assume: 0, ran: false };
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken', ui),
    renderFixed: (vp) => setup(vp, 'fixed', ui),
  });
}
