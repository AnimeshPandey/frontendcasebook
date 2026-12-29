// Filters the drills list by level and time, and marks what this browser has solved.
const form = document.querySelector('[data-drill-filter]');
const rows = [...document.querySelectorAll('.entry[data-level]')];
let solved = {};
try { solved = JSON.parse(localStorage.getItem('casebook-drills-v1')) || {}; } catch (e) { /* storage is off */ }
const done = (row) => Boolean(solved[row.querySelector('a').pathname.split('/').filter(Boolean).pop()]);
for (const row of rows) if (done(row)) row.querySelector('.entry__facts').append(' · solved');

const { level, time, unsolved } = form.elements;
const count = form.querySelector('[data-drill-count]');
const asked = new URLSearchParams(location.search);
for (const field of [level, time]) {
  const value = asked.get(field.name);
  if ([...field.options].some((option) => option.value === value)) field.value = value;
}
unsolved.checked = asked.get('unsolved') === '1';

function apply() {
  let shown = 0;
  for (const row of rows) {
    row.hidden = Boolean((level.value && row.dataset.level !== level.value)
      || (time.value && Number(row.dataset.minutes) > Number(time.value))
      || (unsolved.checked && done(row)));
    shown += !row.hidden;
  }
  for (const group of document.querySelectorAll('[data-drill-group]')) {
    group.hidden = !group.querySelector('.entry:not([hidden])');
    document.querySelector(`[data-drill-chip="${group.dataset.drillGroup}"]`).hidden = group.hidden;
  }
  const mine = rows.filter(done).length;
  count.textContent = `${shown} of ${rows.length} drills shown${mine ? `. ${mine} solved in this browser` : ''}.`;
  const query = new URLSearchParams(new FormData(form));
  for (const [name, value] of [...query]) if (!value) query.delete(name);
  history.replaceState(null, '', query.size ? `?${query}` : location.pathname);
}

form.addEventListener('change', apply);
form.hidden = false;
apply();
