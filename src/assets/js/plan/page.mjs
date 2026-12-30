import { buildPlan, readSaved, addDays, KEY, DAYS } from './two-weeks.mjs';

const $ = (s, r = document) => r.querySelector(s);
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids);
  return n;
};
const tracks = JSON.parse($('#plan-tracks').textContent);
const byId = new Map(tracks.map((t) => [t.id, t]));
const { guides, rounds } = JSON.parse($('#plan-extras').textContent);
const form = $('[data-plan-form]'), out = $('[data-plan]'), err = $('[data-plan-error]');
const pre = document.documentElement.dataset.pathPrefix || '/';
const href = (p) => pre.replace(/\/$/, '') + p;
const local = (d = new Date()) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const fmt = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

let saved = null;
try { saved = readSaved(localStorage.getItem(KEY)); } catch (e) { /* storage blocked */ }

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(saved)); return true; } catch (e) {
    err.textContent = 'This browser blocked saving, so the plan will be gone when you leave. Check that site storage is allowed.';
    return false;
  }
}

function show() {
  const picked = saved.tracks.map((id) => byId.get(id)).filter(Boolean);
  const plan = buildPlan({ tracks: picked, start: saved.start, level: saved.level, guides, rounds });
  const today = local();
  $('[data-plan-summary]').textContent = `${plan.cases} cases over ${DAYS} days, ${fmt(saved.start)} to ${fmt(addDays(saved.start, DAYS - 1))}, at ${saved.level} level.`
    + (plan.skipped ? ` ${plan.skipped} more cases in these topics did not fit. The plan takes the first ones in each path; the rest are on the track pages.` : '');
  const list = $('[data-plan-days]');
  list.replaceChildren(...plan.days.map((d) => {
    const head = el('h3', { className: 'reader-plan__day' }, `Day ${d.n} · `, el('time', { dateTime: d.date }, fmt(d.date)), d.date === today ? ' (today)' : '');
    const tasks = el('ul', { className: 'reader-plan__tasks' }, ...d.tasks.map((t) => {
      const box = el('input', { type: 'checkbox', checked: saved.done.includes(t.id) });
      box.dataset.task = t.id;
      const tick = el('label', { className: 'reader-plan__tick' }, box, el('span', { className: 'visually-hidden' }, `Done: ${t.label}`));
      return el('li', {}, tick, el('a', { href: href(t.href) }, t.label));
    }));
    const li = el('li', { className: 'reader-plan__row' }, head, tasks);
    if (d.date === today) li.setAttribute('aria-current', 'date');
    return li;
  }));
  form.hidden = true;
  out.hidden = false;
}

$('[data-plan-days]').addEventListener('change', (e) => {
  const id = e.target.dataset.task;
  if (!id) return;
  saved.done = saved.done.filter((x) => x !== id).concat(e.target.checked ? [id] : []);
  save();
});

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const fd = new FormData(form);
  const next = { v: 1, start: fd.get('start'), tracks: fd.getAll('t'), level: fd.get('l'), done: [] };
  if (!next.tracks.length) { err.textContent = 'Pick at least one topic.'; form.querySelector('input[name="t"]').focus(); return; }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(next.start || '')) { err.textContent = 'Choose the day you start.'; $('#plan-start').focus(); return; }
  err.textContent = '';
  if (saved && saved.start === next.start && saved.level === next.level && saved.tracks.join() === next.tracks.join()) next.done = saved.done;
  saved = next;
  save();
  show();
  $('#plan-h').focus();
});

$('[data-plan-edit]').addEventListener('click', () => {
  form.querySelectorAll('input[name="t"]').forEach((b) => { b.checked = saved.tracks.includes(b.value); });
  form.querySelectorAll('input[name="l"]').forEach((b) => { b.checked = b.value === saved.level; });
  $('#plan-start').value = saved.start;
  out.hidden = true;
  form.hidden = false;
  form.querySelector('input[name="t"]').focus();
});

$('[data-plan-clear]').addEventListener('click', () => {
  if (!window.confirm('Delete this plan and its ticks from this device?')) return;
  try { localStorage.removeItem(KEY); } catch (e) { /* nothing saved */ }
  saved = null;
  out.hidden = true;
  form.reset();
  $('#plan-start').value = local();
  form.hidden = false;
  form.querySelector('input[name="t"]').focus();
});

$('#plan-start').value = local();
if (saved) show(); else form.hidden = false;
